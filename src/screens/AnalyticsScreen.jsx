import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, startOfDay, endOfDay, subDays } from 'date-fns';
import { db } from '../db/db';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { AreaChart, Area, XAxis, ResponsiveContainer, Tooltip } from 'recharts';

function StatPill({ icon, label, value, unit, color = '#7ed99e' }) {
    return (
        <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 20,
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            backdropFilter: 'blur(24px)',
            position: 'relative',
            overflow: 'hidden',
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{
                    width: 36, height: 36, borderRadius: 12,
                    background: `${color}18`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                    <span className="material-symbols-outlined" style={{ fontSize: 18, color }}>
                        {icon}
                    </span>
                </div>
                <span style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', fontFamily: 'var(--font-label)' }}>
                    {label}
                </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)', fontFamily: 'var(--font-headline)' }}>
                    {value}
                </span>
                {unit && <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>{unit}</span>}
            </div>
        </div>
    );
}

export default function AnalyticsScreen() {
    const { selectedDate } = useApp();
    const { theme } = useTheme();
    const [weekRange] = useState(7);

    const user = useLiveQuery(async () => {
        const users = await db.users.toArray();
        return users[0] || { id: 1, name: 'HealthSync', targetCalories: 2000, waterGoalMl: 2000 };
    });

    const CALORIE_GOAL = user?.targetCalories || 2000;
    const WATER_GOAL = user?.waterGoalMl || 2000;

    const todayDietLogs = useLiveQuery(async () => {
        const s = startOfDay(selectedDate).toISOString();
        const e = endOfDay(selectedDate).toISOString();
        return db.dietLogs.where('loggedAt').between(s, e).toArray();
    }, [selectedDate]) ?? [];

    const todayGymLogs = useLiveQuery(async () => {
        const s = startOfDay(selectedDate).toISOString();
        const e = endOfDay(selectedDate).toISOString();
        return db.gymLogs.where('loggedAt').between(s, e).toArray();
    }, [selectedDate]) ?? [];

    const todayWater = useLiveQuery(async () => {
        const s = startOfDay(selectedDate).toISOString();
        const e = endOfDay(selectedDate).toISOString();
        if (!user?.id) return [];
        return db.waterLogs.where('loggedAt').between(s, e).and(l => l.userId === user.id).toArray();
    }, [selectedDate, user?.id]) ?? [];

    const weightLogs = useLiveQuery(() =>
        db.weightLogs.orderBy('loggedAt').reverse().limit(14).toArray()
    ) ?? [];

    const wellness = useLiveQuery(async () => {
        if (!user?.id) return null;
        const today = format(selectedDate, 'yyyy-MM-dd');
        const logs = await db.healthMetrics.where('userId').equals(user.id).toArray();
        const todayLogs = logs.filter(l => l.loggedAt.startsWith(today));
        
        return {
            heartRate: todayLogs.find(l => l.type === 'heartRate')?.value || null,
            sleep: todayLogs.find(l => l.type === 'sleep')?.value || null,
            recovery: todayLogs.find(l => l.type === 'recovery')?.value || null,
        };
    }, [selectedDate, user?.id]);

    const totals = useMemo(() => todayDietLogs.reduce(
        (acc, l) => ({
            calories: acc.calories + (l.calories || 0),
            protein: acc.protein + (l.protein || 0),
            carbs: acc.carbs + (l.carbs || 0),
            fat: acc.fat + (l.fat || 0),
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
    ), [todayDietLogs]);

    const totalWaterMl = todayWater.reduce((s, l) => s + (l.amountMl || 250), 0);
    const caloriePct = Math.min(totals.calories / CALORIE_GOAL, 1);
    const waterPct = Math.min(totalWaterMl / WATER_GOAL, 1);

    // Calorie ring SVG
    const R = 52;
    const C = 2 * Math.PI * R;
    const strokeDashoffset = C - caloriePct * C;

    const weeklyCalData = useLiveQuery(async () => {
        const days = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 6 - i));
        return Promise.all(days.map(async d => {
            const logs = await db.dietLogs.where('loggedAt').between(startOfDay(d).toISOString(), endOfDay(d).toISOString()).toArray();
            return {
                day: format(d, 'EEE'),
                kcal: logs.reduce((s, l) => s + (l.calories || 0), 0),
            };
        }));
    }) ?? [];

    const greeting = (() => {
        const h = new Date().getHours();
        if (h < 12) return 'Good Morning';
        if (h < 17) return 'Good Afternoon';
        return 'Good Evening';
    })();

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', paddingBottom: 100 }}>
            {/* ─── Header ─── */}
            <header style={{
                padding: '52px 20px 20px',
                background: 'linear-gradient(180deg, rgba(126,217,158,0.06) 0%, transparent 100%)',
            }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.14em', color: 'var(--text-muted)', marginBottom: 4 }}>
                    {greeting}
                </p>
                <h1 style={{ fontFamily: 'var(--font-headline)', fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)', lineHeight: 1.15 }}>
                    HealthSync<span style={{ color: 'var(--accent)' }}>.</span>
                </h1>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    {format(selectedDate, 'EEEE, d MMM yyyy')}
                </p>
            </header>

            <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* ─── Calorie Ring Hero ─── */}
                <section style={{
                    background: 'var(--bg-card)',
                    backdropFilter: 'blur(24px)',
                    border: '1px solid var(--border)',
                    borderRadius: 28,
                    padding: '28px 24px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 24,
                    boxShadow: 'var(--shadow-glow)',
                    position: 'relative',
                    overflow: 'hidden',
                }}>
                    {/* Glow orb */}
                    <div style={{ position: 'absolute', top: -40, right: -40, width: 140, height: 140, background: 'var(--accent)', borderRadius: '50%', filter: 'blur(80px)', opacity: 0.1 }} />

                    {/* Ring SVG */}
                    <div style={{ position: 'relative', flexShrink: 0, width: 128, height: 128 }}>
                        <svg width="128" height="128" viewBox="0 0 128 128" style={{ transform: 'rotate(-90deg)' }}>
                            {/* Defs gradient */}
                            <defs>
                                <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#7ed99e" />
                                    <stop offset="100%" stopColor="#5ddda1" />
                                </linearGradient>
                            </defs>
                            <circle cx="64" cy="64" r={R} fill="none" stroke="rgba(126,217,158,0.08)" strokeWidth="10" />
                            <circle
                                cx="64" cy="64" r={R} fill="none"
                                stroke="url(#ringGrad)"
                                strokeWidth="10"
                                strokeLinecap="round"
                                strokeDasharray={C}
                                strokeDashoffset={strokeDashoffset}
                                style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.4,0,0.2,1)', filter: 'drop-shadow(0 0 8px rgba(126,217,158,0.5))' }}
                            />
                        </svg>
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                            <span style={{ fontFamily: 'var(--font-headline)', fontSize: 22, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
                                {totals.calories}
                            </span>
                            <span style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--accent)', marginTop: 2 }}>
                                kcal
                            </span>
                        </div>
                    </div>

                    {/* Right side */}
                    <div style={{ flex: 1 }}>
                        <div style={{ marginBottom: 4 }}>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)' }}>
                                Remaining
                            </p>
                            <p style={{ fontFamily: 'var(--font-headline)', fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
                                {Math.max(0, CALORIE_GOAL - totals.calories)}
                            </p>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>of {CALORIE_GOAL} goal</p>
                        </div>

                        {/* Macro bars */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
                            {[
                                { label: 'Protein', val: totals.protein, max: 150, color: '#60a5fa', unit: 'g' },
                                { label: 'Carbs', val: totals.carbs, max: 250, color: '#fbbf24', unit: 'g' },
                                { label: 'Fat', val: totals.fat, max: 70, color: '#f87171', unit: 'g' },
                            ].map(m => (
                                <div key={m.label}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                        <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '.05em' }}>{m.label}</span>
                                        <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, color: m.color }}>{m.val}{m.unit}</span>
                                    </div>
                                    <div style={{ height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.06)' }}>
                                        <div style={{ height: '100%', borderRadius: 999, background: m.color, width: `${Math.min(m.val / m.max * 100, 100)}%`, transition: 'width .8s cubic-bezier(.4,0,.2,1)' }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ─── Stats grid ─── */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <StatPill icon="fitness_center" label="Workouts" value={todayGymLogs.length} unit="sessions" color="#7ed99e" />
                    <StatPill icon="water_drop" label="Hydration" value={`${(totalWaterMl / 1000).toFixed(1)}`} unit="L" color="#38bdf8" />
                    <StatPill icon="monitor_weight" label="Cal Burned" value={Math.round(todayGymLogs.reduce((a, l) => a + (l.durationMins ? l.durationMins * 8 : 150), 0))} unit="kcal" color="#a78bfa" />
                    <StatPill icon="restaurant" label="Meals" value={todayDietLogs.length} unit="logged" color="#fbbf24" />
                </div>

                {/* ─── Wellness Metrics ─── */}
                {(wellness?.heartRate || wellness?.sleep || wellness?.recovery) && (
                    <section style={{
                        background: 'var(--bg-card)', backdropFilter: 'blur(24px)', border: '1px solid var(--border)',
                        borderRadius: 24, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 16
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>Integrative Wellness</p>
                            <span className="material-symbols-outlined" style={{ fontSize: 18, color: 'var(--text-muted)' }}>health_and_safety</span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                            {wellness.heartRate && (
                                <div style={{ textAlign: 'center' }}>
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>Heart Rate</p>
                                    <p style={{ fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 800, color: '#ff4d4d' }}>{wellness.heartRate} <span style={{ fontSize: 9, opacity: 0.6 }}>bpm</span></p>
                                </div>
                            )}
                            {wellness.sleep && (
                                <div style={{ textAlign: 'center' }}>
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>Sleep Qual.</p>
                                    <p style={{ fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 800, color: '#b794f4' }}>{wellness.sleep}%</p>
                                </div>
                            )}
                            {wellness.recovery && (
                                <div style={{ textAlign: 'center' }}>
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>Recovery</p>
                                    <p style={{ fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 800, color: 'var(--accent)' }}>{wellness.recovery}</p>
                                </div>
                            )}
                        </div>
                    </section>
                )}

                {/* ─── Hydration bar ─── */}
                <section style={{
                    background: 'var(--bg-card)',
                    backdropFilter: 'blur(24px)',
                    border: '1px solid var(--border)',
                    borderRadius: 24,
                    padding: '18px 20px',
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ width: 34, height: 34, borderRadius: 12, background: 'rgba(56,189,248,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <span className="material-symbols-outlined" style={{ color: '#38bdf8', fontSize: 18, fontVariationSettings: "'FILL' 1" }}>water_drop</span>
                            </div>
                            <div>
                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>Hydration</p>
                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', fontWeight: 500 }}>{totalWaterMl}ml of {WATER_GOAL}ml</p>
                            </div>
                        </div>
                        <span style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 18, color: '#38bdf8' }}>{Math.round(waterPct * 100)}%</span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: 'rgba(56,189,248,0.08)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', borderRadius: 999, background: 'linear-gradient(90deg,#38bdf8,#7dd3fc)', width: `${waterPct * 100}%`, transition: 'width 1s ease', boxShadow: '0 0 12px rgba(56,189,248,0.4)' }} />
                    </div>
                </section>

                {/* ─── Weekly Calorie Trend ─── */}
                {weeklyCalData.length > 0 && (
                    <section style={{
                        background: 'var(--bg-card)',
                        backdropFilter: 'blur(24px)',
                        border: '1px solid var(--border)',
                        borderRadius: 24,
                        padding: '20px 20px',
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
                            <div>
                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>Weekly Intake</p>
                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', fontWeight: 500 }}>Last 7 days (kcal)</p>
                            </div>
                            <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, color: 'var(--accent)', background: 'rgba(126,217,158,0.1)', padding: '4px 10px', borderRadius: 99, border: '1px solid rgba(126,217,158,0.2)' }}>
                                Trend
                            </span>
                        </div>
                        <div style={{ height: 100 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={weeklyCalData} margin={{ top: 5, right: 0, bottom: 0, left: 0 }}>
                                    <defs>
                                        <linearGradient id="calGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#7ed99e" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#7ed99e" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#889489', fontFamily: 'var(--font-label)' }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text-primary)', fontSize: 12 }}
                                        cursor={{ stroke: 'rgba(126,217,158,0.2)' }}
                                    />
                                    <Area type="monotone" dataKey="kcal" stroke="#7ed99e" strokeWidth={2.5} fill="url(#calGrad)" dot={false} activeDot={{ r: 5, fill: '#7ed99e', stroke: '#0e0e0e', strokeWidth: 2 }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </section>
                )}

                {/* ─── Today's Meals Quick List ─── */}
                {todayDietLogs.length > 0 && (
                    <section>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.12em', color: 'var(--text-muted)', marginBottom: 10 }}>
                            Regional Meal Ledger
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {todayDietLogs.slice(0, 4).map(log => (
                                <div key={log.id} style={{
                                    background: 'var(--bg-card)',
                                    border: '1px solid var(--border)',
                                    borderRadius: 18,
                                    padding: '12px 16px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 14,
                                    backdropFilter: 'blur(20px)',
                                }}>
                                    <div style={{ width: 40, height: 40, borderRadius: 13, background: 'rgba(126,217,158,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0, overflow: 'hidden' }}>
                                        {log.imageUrl ? <img src={log.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 13 }} /> : <span className="material-symbols-outlined" style={{ color: 'var(--accent)' }}>restaurant</span>}
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.foodName}</p>
                                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{log.mealType} • {log.loggedAt ? format(new Date(log.loggedAt), 'HH:mm') : ''}</p>
                                    </div>
                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 15, color: 'var(--accent)' }}>{log.calories}</p>
                                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>kcal</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {todayDietLogs.length === 0 && (
                    <section style={{
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border)',
                        borderRadius: 24,
                        padding: 28,
                        textAlign: 'center',
                        backdropFilter: 'blur(20px)',
                    }}>
                        <span className="material-symbols-outlined" style={{ fontSize: 36, color: 'var(--text-muted)', opacity: 0.5, display: 'block', marginBottom: 12 }}>restaurant</span>
                        <p style={{ fontFamily: 'var(--font-headline)', fontSize: 16, fontWeight: 700, color: 'var(--text-secondary)' }}>No meals logged today</p>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>Head to the Diet tab to start tracking</p>
                    </section>
                )}
            </main>
        </div>
    );
}
