import { useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, startOfDay, endOfDay, subDays } from 'date-fns';
import { db } from '../db/db';

// ─── Gemini API Helper ────────────────────────────────────────────────────────
async function callGemini(apiKey, messages, systemPrompt) {
    const contents = messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
    }));

    const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                system_instruction: { parts: [{ text: systemPrompt }] },
                contents,
                generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
            }),
        }
    );
    if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err?.error?.message || `Gemini API error: ${resp.status}`);
    }
    const data = await resp.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response from AI.';
}

// ─── Offline Rule-Based Insights ──────────────────────────────────────────────
function generateOfflineInsights(user, dietLogs, gymLogs, waterLogs) {
    const insights = [];
    const totalCals = dietLogs.reduce((s, l) => s + (l.calories || 0), 0);
    const totalProtein = dietLogs.reduce((s, l) => s + (l.protein || 0), 0);
    const totalWater = waterLogs.reduce((s, l) => s + (l.amountMl || 250), 0);
    const calGoal = user?.targetCalories || 2000;
    const waterGoal = user?.waterGoalMl || 2000;

    // Calorie insight
    if (totalCals === 0) {
        insights.push({ icon: 'restaurant', color: '#fbbf24', title: 'No meals logged today', body: 'Start logging your meals to get personalized nutrition advice. Tap the Diet tab to begin!' });
    } else if (totalCals < calGoal * 0.5) {
        insights.push({ icon: 'warning', color: '#f87171', title: 'Low calorie intake', body: `You've only consumed ${totalCals} kcal — that's ${Math.round((totalCals / calGoal) * 100)}% of your ${calGoal} kcal goal. Consider adding a protein-rich meal.` });
    } else if (totalCals > calGoal) {
        insights.push({ icon: 'trending_up', color: '#fbbf24', title: 'Over calorie goal', body: `You're at ${totalCals} kcal, which is ${totalCals - calGoal} kcal over your daily goal. Consider lighter options for your remaining meals.` });
    } else {
        insights.push({ icon: 'check_circle', color: '#7ed99e', title: 'Nutrition on track', body: `Great progress! ${totalCals} of ${calGoal} kcal consumed. You have ${calGoal - totalCals} kcal remaining today.` });
    }

    // Protein insight
    const proteinGoal = (user?.weightKg || 70) * 1.6; // 1.6g per kg bodyweight
    if (totalProtein > 0 && totalProtein < proteinGoal * 0.5) {
        insights.push({ icon: 'fitness_center', color: '#60a5fa', title: 'Protein boost needed', body: `Only ${totalProtein}g protein so far (goal: ~${Math.round(proteinGoal)}g). Add chicken breast, eggs, paneer, or a protein shake to hit your target.` });
    } else if (totalProtein >= proteinGoal * 0.8) {
        insights.push({ icon: 'verified', color: '#7ed99e', title: 'Protein game strong', body: `${totalProtein}g protein logged — you're ${Math.round((totalProtein / proteinGoal) * 100)}% towards your daily protein target. Keep it up!` });
    }

    // Water insight
    if (totalWater < waterGoal * 0.3) {
        insights.push({ icon: 'water_drop', color: '#38bdf8', title: 'Stay hydrated!', body: `Only ${totalWater}ml of ${waterGoal}ml consumed. You need ${waterGoal - totalWater}ml more. Drink a glass of water now!` });
    } else if (totalWater >= waterGoal) {
        insights.push({ icon: 'water_drop', color: '#7ed99e', title: 'Hydration goal reached!', body: `You've hit your ${waterGoal / 1000}L water goal. Excellent discipline!` });
    }

    // Gym insight
    if (gymLogs.length === 0) {
        const hour = new Date().getHours();
        if (hour < 17) {
            insights.push({ icon: 'directions_run', color: '#a78bfa', title: 'No workout yet', body: 'Still time to train today! Even a 20-minute bodyweight session helps maintain consistency. Check the Gym tab for ideas.' });
        }
    } else {
        const volume = gymLogs.reduce((s, l) => s + ((l.weightKg || 0) * (l.sets || 0) * (l.reps || 0)), 0);
        const exerciseNames = gymLogs.map(l => l.exerciseName).join(', ');
        insights.push({ icon: 'emoji_events', color: '#fbbf24', title: `${gymLogs.length} exercises completed!`, body: `Today: ${exerciseNames}. ${volume > 0 ? `Total volume: ${volume.toLocaleString()} kg.` : ''} Solid session!` });
    }

    return insights;
}

// ─── Build system prompt with user context ────────────────────────────────────
function buildSystemPrompt(user, dietLogs, gymLogs, waterLogs) {
    const totalCals = dietLogs.reduce((s, l) => s + (l.calories || 0), 0);
    const totalProtein = dietLogs.reduce((s, l) => s + (l.protein || 0), 0);
    const totalCarbs = dietLogs.reduce((s, l) => s + (l.carbs || 0), 0);
    const totalFat = dietLogs.reduce((s, l) => s + (l.fat || 0), 0);
    const totalWater = waterLogs.reduce((s, l) => s + (l.amountMl || 250), 0);
    const meals = dietLogs.map(l => `${l.foodName} (${l.calories} kcal, ${l.mealType})`).join(', ');
    const exercises = gymLogs.map(l => {
        let detail = l.exerciseName;
        if (l.sets && l.reps) detail += ` ${l.sets}×${l.reps}`;
        if (l.weightKg) detail += ` @ ${l.weightKg}kg`;
        return detail;
    }).join(', ');

    return `You are FitTrack AI Coach — a friendly, knowledgeable fitness and nutrition coach.
You know the user's data:
- Name: ${user?.name || 'User'}
- Age: ${user?.age || 'unknown'}, Gender: ${user?.gender || 'unknown'}
- Weight: ${user?.weightKg || 'unknown'}kg, Height: ${user?.heightCm || 'unknown'}cm
- Target weight: ${user?.targetWeight || 'not set'}kg
- Daily calorie goal: ${user?.targetCalories || 2000} kcal
- Activity level: ${user?.activityLevel || 'Moderate'}

TODAY's data (${format(new Date(), 'EEEE, d MMM yyyy')}):
- Calories consumed: ${totalCals} kcal (Protein: ${totalProtein}g, Carbs: ${totalCarbs}g, Fat: ${totalFat}g)
- Meals logged: ${meals || 'none yet'}
- Workouts: ${exercises || 'none yet'}
- Water: ${totalWater}ml of ${user?.waterGoalMl || 2000}ml goal

Guidelines:
- Keep responses concise (2-4 sentences), friendly, and actionable
- Reference their actual data when giving advice
- Suggest specific Indian/Kerala foods they might enjoy
- Use evidence-based training advice
- If asked about medical topics, politely redirect to a doctor
- Be encouraging but honest`;
}

export default function CoachScreen() {
    const [chatInput, setChatInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const chatEndRef = useRef(null);

    const apiKey = localStorage.getItem('fittrack_gemini_key') || '';

    const user = useLiveQuery(async () => {
        const users = await db.users.toArray();
        return users[0] || { name: 'User', targetCalories: 2000, waterGoalMl: 2000 };
    });

    const todayDietLogs = useLiveQuery(async () => {
        const s = startOfDay(new Date()).toISOString(), e = endOfDay(new Date()).toISOString();
        return db.dietLogs.where('loggedAt').between(s, e).toArray();
    }) ?? [];

    const todayGymLogs = useLiveQuery(async () => {
        const s = startOfDay(new Date()).toISOString(), e = endOfDay(new Date()).toISOString();
        return db.gymLogs.where('loggedAt').between(s, e).toArray();
    }) ?? [];

    const todayWaterLogs = useLiveQuery(async () => {
        if (!user?.id) return [];
        const s = startOfDay(new Date()).toISOString(), e = endOfDay(new Date()).toISOString();
        return db.waterLogs.where('loggedAt').between(s, e).and(l => l.userId === user.id).toArray();
    }, [user?.id]) ?? [];

    const chatHistory = useLiveQuery(() =>
        db.coachMessages.orderBy('createdAt').toArray()
    ) ?? [];

    const offlineInsights = user ? generateOfflineInsights(user, todayDietLogs, todayGymLogs, todayWaterLogs) : [];

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatHistory.length, isLoading]);

    async function sendMessage(text) {
        if (!text.trim()) return;
        setChatInput('');
        setError(null);

        // Save user message
        await db.coachMessages.add({ role: 'user', text: text.trim(), createdAt: new Date().toISOString() });

        if (!apiKey) {
            await db.coachMessages.add({
                role: 'assistant',
                text: 'I need a Gemini API key to chat. Go to Settings → AI Coach to add your free API key from aistudio.google.com. Meanwhile, check the insights above for data-driven advice!',
                createdAt: new Date().toISOString(),
            });
            return;
        }

        setIsLoading(true);
        try {
            const recentMessages = chatHistory.slice(-10).concat({ role: 'user', text: text.trim() });
            const systemPrompt = buildSystemPrompt(user, todayDietLogs, todayGymLogs, todayWaterLogs);
            const reply = await callGemini(apiKey, recentMessages, systemPrompt);
            await db.coachMessages.add({ role: 'assistant', text: reply, createdAt: new Date().toISOString() });
        } catch (err) {
            setError(err.message);
            await db.coachMessages.add({
                role: 'assistant',
                text: `Sorry, I couldn't connect. Error: ${err.message}. Check your API key in Settings.`,
                createdAt: new Date().toISOString(),
            });
        } finally {
            setIsLoading(false);
        }
    }

    async function clearChat() {
        await db.coachMessages.clear();
    }

    const SUGGESTIONS = [
        'What should I eat for dinner?',
        'Rate my protein intake today',
        'Suggest a workout for today',
        'How many calories left?',
        'Kerala diet plan for cutting',
    ];

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', paddingBottom: 100, display: 'flex', flexDirection: 'column' }}>
            {/* ─── Header ─── */}
            <header style={{
                padding: '52px 20px 16px',
                background: 'linear-gradient(180deg, rgba(167,139,250,0.06) 0%, transparent 100%)',
                flexShrink: 0,
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.14em', color: '#a78bfa', marginBottom: 4 }}>AI FITNESS COACH</p>
                        <h1 style={{ fontFamily: 'var(--font-headline)', fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>Coach<span style={{ color: 'var(--accent)' }}>.</span></h1>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <div style={{
                            padding: '6px 12px', borderRadius: 99,
                            background: apiKey ? 'rgba(126,217,158,0.1)' : 'rgba(251,191,36,0.1)',
                            border: `1px solid ${apiKey ? 'rgba(126,217,158,0.3)' : 'rgba(251,191,36,0.3)'}`,
                        }}>
                            <span style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, color: apiKey ? '#7ed99e' : '#fbbf24' }}>
                                {apiKey ? 'AI Online' : 'Offline Mode'}
                            </span>
                        </div>
                        {chatHistory.length > 0 && (
                            <button onClick={clearChat} style={{
                                width: 32, height: 32, borderRadius: 10, background: 'var(--bg-card)',
                                border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)',
                            }}>
                                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>
                            </button>
                        )}
                    </div>
                </div>
            </header>

            {/* ─── Smart Insights (always shown) ─── */}
            <div style={{ padding: '0 16px 12px', flexShrink: 0 }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.12em', color: 'var(--text-muted)', marginBottom: 10 }}>Today's Insights</p>
                <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }} className="hide-scrollbar">
                    {offlineInsights.map((insight, i) => (
                        <div key={i} style={{
                            minWidth: 240, background: 'var(--bg-card)', border: `1px solid ${insight.color}20`,
                            borderRadius: 20, padding: '14px 16px', flexShrink: 0, position: 'relative', overflow: 'hidden',
                        }}>
                            <div style={{ position: 'absolute', top: -20, right: -20, width: 60, height: 60, background: insight.color, borderRadius: '50%', filter: 'blur(40px)', opacity: 0.1 }} />
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                                <div style={{ width: 32, height: 32, borderRadius: 10, background: `${insight.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <span className="material-symbols-outlined" style={{ color: insight.color, fontSize: 18, fontVariationSettings: "'FILL' 1" }}>{insight.icon}</span>
                                </div>
                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>{insight.title}</p>
                            </div>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>{insight.body}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* ─── Chat Messages ─── */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 10, minHeight: 200 }}>
                {chatHistory.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '32px 0' }}>
                        <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: 32, color: '#a78bfa', fontVariationSettings: "'FILL' 1" }}>smart_toy</span>
                        </div>
                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)', marginBottom: 6 }}>Ask me anything</p>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                            {apiKey ? 'Powered by Gemini AI with your fitness data' : 'Add a Gemini API key in Settings for AI responses'}
                        </p>
                    </div>
                )}
                {chatHistory.map(msg => (
                    <div key={msg.id} style={{
                        display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                    }}>
                        <div style={{
                            maxWidth: '82%', padding: '12px 16px', borderRadius: msg.role === 'user' ? '20px 20px 4px 20px' : '20px 20px 20px 4px',
                            background: msg.role === 'user' ? 'var(--accent)' : 'var(--bg-card)',
                            border: msg.role === 'user' ? 'none' : '1px solid var(--border)',
                            color: msg.role === 'user' ? '#003921' : 'var(--text-primary)',
                        }}>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 13, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{msg.text}</p>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, color: msg.role === 'user' ? '#003921aa' : 'var(--text-muted)', marginTop: 6, textAlign: 'right' }}>
                                {format(new Date(msg.createdAt), 'HH:mm')}
                            </p>
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                        <div style={{ padding: '14px 20px', borderRadius: '20px 20px 20px 4px', background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', gap: 6 }}>
                                {[0, 1, 2].map(i => (
                                    <div key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: '#a78bfa', animation: `bounce 1.4s infinite ${i * 0.2}s` }} />
                                ))}
                            </div>
                        </div>
                    </div>
                )}
                {error && (
                    <div style={{ padding: '10px 14px', borderRadius: 14, background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)' }}>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: '#f87171' }}>{error}</p>
                    </div>
                )}
                <div ref={chatEndRef} />
            </div>

            {/* ─── Suggestions ─── */}
            {chatHistory.length === 0 && (
                <div style={{ padding: '8px 16px', display: 'flex', gap: 8, overflowX: 'auto', flexShrink: 0 }} className="hide-scrollbar">
                    {SUGGESTIONS.map(q => (
                        <button key={q} onClick={() => sendMessage(q)} style={{
                            padding: '8px 14px', borderRadius: 99, fontSize: 11, fontWeight: 600, fontFamily: 'var(--font-label)', whiteSpace: 'nowrap',
                            background: 'rgba(167,139,250,0.08)', color: '#a78bfa', border: '1px solid rgba(167,139,250,0.2)',
                        }}>{q}</button>
                    ))}
                </div>
            )}

            {/* ─── Chat Input ─── */}
            <div style={{ padding: '12px 16px', flexShrink: 0 }}>
                <div style={{ display: 'flex', gap: 10 }}>
                    <input
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(chatInput)}
                        placeholder="Ask about diet, workout, or goals…"
                        style={{
                            flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
                            borderRadius: 16, padding: '14px 16px', fontFamily: 'var(--font-label)',
                            fontSize: 14, color: 'var(--text-primary)', outline: 'none',
                        }}
                    />
                    <button
                        onClick={() => sendMessage(chatInput)}
                        disabled={isLoading || !chatInput.trim()}
                        style={{
                            width: 48, height: 48, borderRadius: 16, background: 'var(--accent)',
                            color: '#003921', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0, boxShadow: '0 0 16px rgba(126,217,158,0.3)', border: 'none',
                            opacity: isLoading || !chatInput.trim() ? 0.5 : 1,
                        }}
                    >
                        <span className="material-symbols-outlined" style={{ fontSize: 22, fontVariationSettings: "'wght' 700" }}>send</span>
                    </button>
                </div>
            </div>

            <style>{`
                @keyframes bounce {
                    0%, 60%, 100% { transform: translateY(0); }
                    30% { transform: translateY(-8px); }
                }
                .hide-scrollbar::-webkit-scrollbar { display: none; }
                .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
            `}</style>
        </div>
    );
}
