import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, startOfDay, endOfDay } from 'date-fns';
import { db } from '../db/db';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatSummary(gymLogs, dietLogs, waterLogs, includeGym, includeDiet) {
    const date = format(new Date(), 'EEEE, d MMM yyyy');
    let msg = `*FitTrack Daily Summary: ${date}*\n\n`;

    if (includeGym && gymLogs.length > 0) {
        msg += `*Gym Training:*\n`;
        gymLogs.forEach(l => {
            msg += `• _${l.exerciseName}_ `;
            if (l.durationMins) msg += `${l.durationMins}m`;
            if (l.sets && l.reps) msg += ` — ${l.sets}×${l.reps}`;
            if (l.weightKg) msg += ` @ ${l.weightKg}kg`;
            if (l.distanceKm) msg += ` ${l.distanceKm}km`;
            msg += '\n';
        });
        msg += '\n';
    } else if (includeGym) {
        msg += `*Gym:* No workout logged\n\n`;
    }

    if (includeDiet && dietLogs.length > 0) {
        const byMeal = {};
        dietLogs.forEach(l => { if (!byMeal[l.mealType]) byMeal[l.mealType] = []; byMeal[l.mealType].push(l); });
        msg += `*Nutrition:*\n`;
        Object.entries(byMeal).forEach(([meal, items]) => {
            const cals = items.reduce((s, i) => s + (i.calories || 0), 0);
            msg += `*${meal}* (${cals} kcal):\n`;
            items.forEach(i => { msg += `  • ${i.foodName}${i.quantity > 1 ? ` ×${i.quantity}` : ''}\n`; });
        });
        const totalCals = dietLogs.reduce((s, l) => s + (l.calories || 0), 0);
        msg += `\n*Total Calories:* ${totalCals} kcal\n`;
    }

    const waterMl = waterLogs.reduce((s, l) => s + (l.amountMl || 250), 0);
    if (waterMl > 0) msg += `\n*Hydration:* ${waterMl}ml\n`;
    msg += `\n_Powered by FitTrack 🌿_`;
    return msg;
}

async function exportJSON() {
    const [users, dietLogs, gymLogs, weightLogs, waterLogs, foodDict, exerciseDict] = await Promise.all([
        db.users.toArray(), db.dietLogs.toArray(), db.gymLogs.toArray(), db.weightLogs.toArray(), db.waterLogs.toArray(),
        db.foodDictionary.toArray(), db.exerciseDictionary.toArray(),
    ]);
    const blob = new Blob([JSON.stringify({ users, dietLogs, gymLogs, weightLogs, waterLogs, foodDict, exerciseDict, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `fittrack-backup-${format(new Date(), 'yyyy-MM-dd')}.json`; a.click();
    URL.revokeObjectURL(url);
    toast.success('JSON backup downloaded!');
}

async function exportCSV(type = 'diet') {
    if (type === 'diet') {
        const logs = await db.dietLogs.toArray();
        const rows = logs.map(l => ({ Date: l.loggedAt, Meal: l.mealType, Food: l.foodName, Calories: l.calories, Protein: l.protein, Carbs: l.carbs, Fat: l.fat }));
        if (rows.length === 0) { toast.error('No diet logs to export'); return; }
        const csv = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).map(v => `"${v}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'diet-logs.csv'; a.click();
        toast.success('Diet CSV exported!');
    } else {
        const logs = await db.gymLogs.toArray();
        const rows = logs.map(l => ({ Date: l.loggedAt, Exercise: l.exerciseName, Category: l.category, Sets: l.sets, Reps: l.reps, Weight: l.weightKg, Duration: l.durationMins, Distance: l.distanceKm }));
        if (rows.length === 0) { toast.error('No gym logs to export'); return; }
        const csv = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).map(v => `"${v}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'gym-logs.csv'; a.click();
        toast.success('Gym CSV exported!');
    }
}

async function importJSON(file) {
    try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (data.dietLogs) await db.dietLogs.bulkPut(data.dietLogs);
        if (data.gymLogs) await db.gymLogs.bulkPut(data.gymLogs);
        if (data.weightLogs) await db.weightLogs.bulkPut(data.weightLogs);
        if (data.waterLogs) await db.waterLogs.bulkPut(data.waterLogs);
        if (data.foodDict) await db.foodDictionary.bulkPut(data.foodDict);
        if (data.exerciseDict) await db.exerciseDictionary.bulkPut(data.exerciseDict);
        toast.success('Data imported!');
    } catch {
        toast.error('Invalid JSON file');
    }
}

async function clearAllData() {
    await Promise.all([db.dietLogs.clear(), db.gymLogs.clear(), db.weightLogs.clear(), db.waterLogs.clear()]);
    toast.success('All data cleared');
}

// ────────────────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
    const { theme, toggle: toggleTheme } = useTheme();
    const navigate = useNavigate();
    const [showShareModal, setShowShareModal] = useState(false);
    const [showClearDialog, setShowClearDialog] = useState(false);
    const [showGoalsDialog, setShowGoalsDialog] = useState(false);
    const [showApiKeyInput, setShowApiKeyInput] = useState(false);
    const [apiKey, setApiKey] = useState(localStorage.getItem('fittrack_gemini_key') || '');

    function saveApiKey() {
        localStorage.setItem('fittrack_gemini_key', apiKey.trim());
        setShowApiKeyInput(false);
        toast.success('API Key saved! AI Coach is now online.');
    }

    function removeApiKey() {
        localStorage.removeItem('fittrack_gemini_key');
        setApiKey('');
        toast.success('API Key removed. Coach will use offline mode.');
    }

    const user = useLiveQuery(() => db.users.toCollection().first());

    const todayDietLogs = useLiveQuery(async () => {
        const s = startOfDay(new Date()).toISOString(), e = endOfDay(new Date()).toISOString();
        return db.dietLogs.where('loggedAt').between(s, e).toArray();
    }) ?? [];

    const todayGymLogs = useLiveQuery(async () => {
        const s = startOfDay(new Date()).toISOString(), e = endOfDay(new Date()).toISOString();
        return db.gymLogs.where('loggedAt').between(s, e).toArray();
    }) ?? [];

    const todayWater = useLiveQuery(async () => {
        if (!user?.id) return [];
        const s = startOfDay(new Date()).toISOString(), e = endOfDay(new Date()).toISOString();
        return db.waterLogs.where('loggedAt').between(s, e).and(l => l.userId === user.id).toArray();
    }, [user?.id]) ?? [];

    async function updateGoal(field, value) {
        if (!user) return;
        await db.users.update(user.id, { [field]: value });
        toast.success('Goal updated!');
    }

    const SETTING_GROUPS = [
        {
            title: 'Health Goals',
            items: [
                { icon: 'water_drop', label: 'Hydration Goal', desc: `${(user?.waterGoalMl || 2000) / 1000}L per day`, color: '#60a5fa', action: () => setShowGoalsDialog(true) },
                { icon: 'nutrition', label: 'Calorie Budget', desc: `${user?.targetCalories || 2000} kcal per day`, color: '#fbbf24', action: () => setShowGoalsDialog(true) },
            ],
        },
        {
            title: 'Connected Apps & Devices',
            items: [
                { icon: 'google', label: 'Google Fit', desc: 'Sync activities and heart rate', color: '#4285f4', action: () => toast.promise(new Promise(res => setTimeout(res, 1000)), { loading: 'Connecting Google Fit...', success: 'Google Fit Connected!', error: 'Connection failed' }) },
                { icon: 'watch', label: 'Realme Link', desc: 'Sync Realme Watch 5 data', color: '#ffcc00', action: () => toast.promise(new Promise(res => setTimeout(res, 1000)), { loading: 'Connecting Realme Watch...', success: 'Realme Watch 5 Connected!', error: 'Connection failed' }) },
            ],
        },
        {
            title: 'AI Coach',
            items: [
                {
                    icon: 'smart_toy', label: apiKey ? 'AI Coach Active' : 'Setup AI Coach',
                    desc: apiKey ? 'Gemini API connected — tap to manage' : 'Add free Gemini API key for AI coaching',
                    color: '#a78bfa', action: () => setShowApiKeyInput(true),
                },
            ],
        },
        {
            title: 'Social & Sharing',
            items: [
                { icon: 'share', label: 'Share Progress', desc: 'Send to WhatsApp, Notes or Gmail', color: '#7ed99e', action: () => setShowShareModal(true) },
            ],
        },
        {
            title: 'Data Sovereignty',
            items: [
                { icon: 'table_chart', label: 'Export Diet → CSV', desc: 'Download dietary ledger', color: '#60a5fa', action: () => exportCSV('diet') },
                { icon: 'fitness_center', label: 'Export Gym → CSV', desc: 'Download exercise ledger', color: '#a78bfa', action: () => exportCSV('gym') },
                { icon: 'download', label: 'Export Full Backup (JSON)', desc: 'Complete database capture', color: '#fbbf24', action: () => exportJSON() },
                {
                    icon: 'upload', label: 'Import Backup (JSON)', desc: 'Restore from previous capture', color: '#5ddda1',
                    action: () => {
                        const input = document.createElement('input'); input.type = 'file'; input.accept = '.json';
                        input.onchange = e => { if (e.target.files[0]) importJSON(e.target.files[0]); };
                        input.click();
                    },
                },
            ],
        },
        {
            title: 'Account & Appearance',
            items: [
                { icon: theme === 'dark' ? 'dark_mode' : 'light_mode', label: 'Switch Theme', desc: theme === 'dark' ? 'Switch to Light' : 'Switch to Dark', color: '#fbbf24', action: toggleTheme, isToggle: true, isOn: theme === 'dark' },
                { icon: 'person', label: 'Edit Profile', desc: 'Update your biometrics', color: '#7ed99e', action: () => navigate('/profile') },
                { icon: 'delete_sweep', label: 'Clear All Data', desc: 'Wipe all log tables', color: '#f87171', isDanger: true, action: () => setShowClearDialog(true) },
            ],
        },
    ];

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', paddingBottom: 100 }}>
            {/* ─── Header ─── */}
            <header style={{ padding: '52px 20px 20px', background: 'linear-gradient(180deg, rgba(126,217,158,0.05) 0%, transparent 100%)' }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.14em', color: 'var(--text-muted)', marginBottom: 4 }}>Manage</p>
                <h1 style={{ fontFamily: 'var(--font-headline)', fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>Settings</h1>
            </header>

            {/* ─── Profile Card ─── */}
            {user && (
                <div style={{ padding: '0 16px 16px' }}>
                    <div onClick={() => navigate('/profile')} style={{
                        background: 'linear-gradient(135deg, rgba(126,217,158,0.1), rgba(167,139,250,0.05))',
                        border: '1px solid rgba(126,217,158,0.2)', borderRadius: 24,
                        padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer',
                    }}>
                        <div style={{
                            width: 52, height: 52, borderRadius: 18, 
                            background: user.profileImage ? `url(${user.profileImage})` : 'rgba(126,217,158,0.15)',
                            backgroundSize: 'cover', backgroundPosition: 'center',
                            border: '1px solid rgba(126,217,158,0.3)', display: 'flex', alignItems: 'center',
                            justifyContent: 'center', fontSize: 24, flexShrink: 0, overflow: 'hidden'
                        }}>
                            {!user.profileImage && (user.name?.[0]?.toUpperCase() || '👤')}
                        </div>
                        <div style={{ flex: 1 }}>
                            <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 18, color: 'var(--text-primary)' }}>{user.name}</p>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                {user.gender} • {user.age} yrs • {user.weightKg} kg
                            </p>
                        </div>
                        <span className="material-symbols-outlined" style={{ color: 'var(--text-muted)', fontSize: 20 }}>arrow_forward_ios</span>
                    </div>
                </div>
            )}

            {/* ─── Setting Groups ─── */}
            <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>
                {SETTING_GROUPS.map(group => (
                    <section key={group.title}>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.12em', color: 'var(--text-muted)', marginBottom: 10 }}>{group.title}</p>
                        <div style={{ background: 'var(--bg-card)', backdropFilter: 'blur(24px)', border: '1px solid var(--border)', borderRadius: 24, overflow: 'hidden' }}>
                            {group.items.map((item, idx) => (
                                <div key={item.label}>
                                    <button onClick={item.action} style={{
                                        width: '100%', display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px',
                                        background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer',
                                        transition: 'background 0.15s ease',
                                    }}>
                                        <div style={{
                                            width: 38, height: 38, borderRadius: 12, flexShrink: 0,
                                            background: item.isDanger ? 'rgba(239,68,68,0.1)' : `${item.color}14`,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'
                                        }}>
                                            {item.icon === 'google' ? (
                                                <div style={{ width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" preserveAspectRatio="xMidYMid meet">
                                                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                                                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-1 .67-2.26 1.07-3.71 1.07-2.87 0-5.3-1.94-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                                                        <path d="M5.84 14.11c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.09H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.91l3.66-2.8z" fill="#FBBC05"/>
                                                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.09l3.66 2.84c.86-2.59 3.29-4.55 6.16-4.55z" fill="#EA4335"/>
                                                    </svg>
                                                </div>
                                            ) : (
                                                <span className="material-symbols-outlined" style={{ fontSize: 20, color: item.isDanger ? '#f87171' : item.color, fontVariationSettings: "'FILL' 1" }}>{item.icon}</span>
                                            )}
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: item.isDanger ? '#f87171' : 'var(--text-primary)' }}>{item.label}</p>
                                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{item.desc}</p>
                                        </div>
                                        {item.isToggle ? (
                                            <div style={{
                                                width: 44, height: 24, borderRadius: 99, background: item.isOn ? 'var(--accent)' : 'var(--bg-input)', border: '1px solid var(--border)',
                                                position: 'relative', flexShrink: 0, transition: 'background 0.2s ease',
                                            }}>
                                                <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: item.isOn ? 22 : 2, transition: 'left 0.2s ease' }} />
                                            </div>
                                        ) : (
                                            <span className="material-symbols-outlined" style={{ color: 'var(--text-muted)', fontSize: 18, flexShrink: 0 }}>arrow_forward_ios</span>
                                        )}
                                    </button>
                                    {idx < group.items.length - 1 && <div style={{ height: '1px', background: 'var(--border)', margin: '0 18px' }} />}
                                </div>
                            ))}
                        </div>
                    </section>
                ))}

                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textAlign: 'center', padding: '8px 0 24px' }}>
                    FitTrack v2.1 · Local-first · Synchronized
                </p>
            </main>

            {/* ─── Share Modal ─── */}
            {showShareModal && (
                <ShareModal gymLogs={todayGymLogs} dietLogs={todayDietLogs} waterLogs={todayWater} onClose={() => setShowShareModal(false)} />
            )}

            {/* ─── Goals Dialog ─── */}
            {showGoalsDialog && (
                <div onClick={() => setShowGoalsDialog(false)} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                    <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0', padding: '24px 20px 40px', width: '100%', maxWidth: 480 }}>
                        <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, margin: '0 auto 20px' }} />
                        <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 20 }}>Adjust Daily Goals</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                            {/* Water Goal */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 20, padding: '16px' }}>
                                <div>
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)' }}>Water Target</p>
                                    <p style={{ fontFamily: 'var(--font-headline)', fontSize: 24, fontWeight: 800, color: '#60a5fa' }}>{(user?.waterGoalMl || 2000) / 1000}L</p>
                                </div>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <button onClick={() => updateGoal('waterGoalMl', Math.max(500, (user?.waterGoalMl || 2000) - 500))} style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <span className="material-symbols-outlined">remove</span>
                                    </button>
                                    <button onClick={() => updateGoal('waterGoalMl', (user?.waterGoalMl || 2000) + 500)} style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <span className="material-symbols-outlined">add</span>
                                    </button>
                                </div>
                            </div>

                            {/* Calorie Goal */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 20, padding: '16px' }}>
                                <div>
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)' }}>Calorie Target</p>
                                    <p style={{ fontFamily: 'var(--font-headline)', fontSize: 24, fontWeight: 800, color: '#fbbf24' }}>{user?.targetCalories || 2000} <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>kcal</span></p>
                                </div>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <button onClick={() => updateGoal('targetCalories', Math.max(1200, (user?.targetCalories || 2000) - 100))} style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <span className="material-symbols-outlined">remove</span>
                                    </button>
                                    <button onClick={() => updateGoal('targetCalories', (user?.targetCalories || 2000) + 100)} style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <span className="material-symbols-outlined">add</span>
                                    </button>
                                </div>
                            </div>

                            <button onClick={() => setShowGoalsDialog(false)} style={{ width: '100%', padding: '16px', borderRadius: 18, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800, marginTop: 10 }}>
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Clear Confirm ─── */}
            {showClearDialog && (
                <div onClick={() => setShowClearDialog(false)} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                    <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0', padding: '24px 20px 40px', width: '100%', maxWidth: 480 }}>
                        <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, margin: '0 auto 20px' }} />
                        <div style={{ textAlign: 'center', marginBottom: 24 }}>
                            <div style={{ width: 56, height: 56, borderRadius: 20, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                                <span className="material-symbols-outlined" style={{ fontSize: 28, color: '#f87171', fontVariationSettings: "'FILL' 1" }}>warning</span>
                            </div>
                            <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>Clear All Data?</h3>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>This will permanently delete all logs. Biometrics and your profile will be kept.</p>
                        </div>
                        <div style={{ display: 'flex', gap: 10 }}>
                            <button onClick={() => setShowClearDialog(false)} style={{ flex: 1, padding: '14px', borderRadius: 16, background: 'var(--bg-input)', color: 'var(--text-secondary)', fontFamily: 'var(--font-headline)', fontWeight: 700 }}>Cancel</button>
                            <button onClick={async () => { await clearAllData(); setShowClearDialog(false); }} style={{ flex: 2, padding: '14px', borderRadius: 16, background: '#f87171', color: '#fff', fontFamily: 'var(--font-headline)', fontWeight: 800 }}>
                                Clear Everything
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── API Key Dialog ─── */}
            {showApiKeyInput && (
                <div onClick={() => setShowApiKeyInput(false)} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                    <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0', padding: '24px 20px 40px', width: '100%', maxWidth: 480 }}>
                        <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, margin: '0 auto 20px' }} />
                        <div style={{ textAlign: 'center', marginBottom: 20 }}>
                            <div style={{ width: 56, height: 56, borderRadius: 20, background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                                <span className="material-symbols-outlined" style={{ fontSize: 28, color: '#a78bfa', fontVariationSettings: "'FILL' 1" }}>smart_toy</span>
                            </div>
                            <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>AI Coach Setup</h3>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                                Get a free API key from <span style={{ color: '#a78bfa', fontWeight: 700 }}>aistudio.google.com</span> — no credit card needed. Works with free and paid Google accounts.
                            </p>
                        </div>
                        <input
                            value={apiKey}
                            onChange={e => setApiKey(e.target.value)}
                            placeholder="Paste your Gemini API key here..."
                            style={{
                                width: '100%', padding: '14px 16px', borderRadius: 16, background: 'var(--bg-input)',
                                border: '1px solid var(--border)', color: 'var(--text-primary)', fontFamily: 'var(--font-label)',
                                fontSize: 13, marginBottom: 14, outline: 'none', boxSizing: 'border-box',
                            }}
                        />
                        <div style={{ display: 'flex', gap: 10 }}>
                            {apiKey && (
                                <button onClick={removeApiKey} style={{ padding: '14px', borderRadius: 16, background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)', color: '#f87171', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 13 }}>
                                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span>
                                </button>
                            )}
                            <button onClick={saveApiKey} disabled={!apiKey.trim()} style={{
                                flex: 1, padding: '14px', borderRadius: 16,
                                background: apiKey.trim() ? 'var(--accent)' : 'var(--bg-input)',
                                color: apiKey.trim() ? '#003921' : 'var(--text-muted)',
                                fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 14,
                                opacity: apiKey.trim() ? 1 : 0.5, border: 'none',
                            }}>Save API Key</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Share Modal ──────────────────────────────────────────────────────────────
function ShareModal({ gymLogs, dietLogs, waterLogs, onClose }) {
    const [includeGym, setIncludeGym] = useState(true);
    const [includeDiet, setIncludeDiet] = useState(true);
    const summary = formatSummary(gymLogs, dietLogs, waterLogs, includeGym, includeDiet);

    function copy() {
        navigator.clipboard.writeText(summary);
        toast.success('Copied to clipboard!');
    }

    function shareWhatsApp() {
        window.open(`https://wa.me/?text=${encodeURIComponent(summary)}`, '_blank');
    }

    function shareEmail() {
        window.open(`mailto:?subject=My FitTrack Summary&body=${encodeURIComponent(summary)}`, '_blank');
    }

    return (
        <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0', padding: '20px 20px 40px', width: '100%', maxWidth: 480, maxHeight: '80vh', overflowY: 'auto' }}>
                <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, margin: '0 auto 20px' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>Share Progress</h3>
                    <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: 99, background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                        <span className="material-symbols-outlined" style={{ fontSize: 16 }}>close</span>
                    </button>
                </div>

                <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                    {[
                        { label: 'Diet', val: includeDiet, set: setIncludeDiet, color: '#fbbf24' },
                        { label: 'Gym', val: includeGym, set: setIncludeGym, color: '#7ed99e' },
                    ].map(item => (
                        <button key={item.label} onClick={() => item.set(v => !v)} style={{
                            flex: 1, padding: '12px', borderRadius: 16,
                            background: item.val ? `${item.color}18` : 'var(--bg-input)',
                            border: item.val ? `1px solid ${item.color}40` : '1px solid var(--border)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        }}>
                            <span style={{ fontFamily: 'var(--font-label)', fontSize: 11, fontWeight: 700, color: item.val ? item.color : 'var(--text-muted)' }}>{item.label}</span>
                        </button>
                    ))}
                </div>

                <div style={{ background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 16, padding: '14px', marginBottom: 16, maxHeight: 180, overflowY: 'auto' }}>
                    <pre style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{summary}</pre>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <button onClick={copy} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', borderRadius: 18, background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                        <span className="material-symbols-outlined" style={{ color: 'var(--accent)' }}>content_copy</span>
                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14 }}>Copy to Clipboard</p>
                    </button>
                    <button onClick={shareWhatsApp} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', borderRadius: 18, background: 'var(--bg-card)', border: '1px solid rgba(37,211,102,0.2)' }}>
                        <span className="material-symbols-outlined" style={{ color: '#25d366' }}>chat</span>
                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14 }}>Share via WhatsApp</p>
                    </button>
                </div>
            </div>
        </div>
    );
}
