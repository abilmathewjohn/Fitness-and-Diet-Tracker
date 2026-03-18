import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, startOfDay, endOfDay, subDays, addDays, eachDayOfInterval } from 'date-fns';
import { db } from '../db/db';
import { useApp } from '../context/AppContext';
import toast from 'react-hot-toast';

const CATEGORIES = ['All', 'Strength', 'Cardio', 'Bodyweight', 'Flexibility', 'Yoga', 'Sport'];

const getExIcon = (cat) => {
    switch (cat) {
        case 'Cardio': return 'directions_run';
        case 'Strength': return 'fitness_center';
        case 'Bodyweight': return 'exercise';
        case 'Flexibility':
        case 'Yoga': return 'self_care';
        case 'Sport': return 'sports_score';
        default: return 'fitness_center';
    }
};

function getFallbackIcon(cat) {
    return FALLBACK_ICONS[cat] || FALLBACK_ICONS.Default;
}

export default function GymScreen() {
    const { selectedDate, setSelectedDate } = useApp();
    const [showAddModal, setShowAddModal] = useState(false);

    const user = useLiveQuery(async () => {
        const users = await db.users.toArray();
        return users[0] || { name: 'HealthSync' };
    });

    const isToday = startOfDay(selectedDate).getTime() === startOfDay(new Date()).getTime();

    const gymLogs = useLiveQuery(async () => {
        const s = startOfDay(selectedDate).toISOString();
        const e = endOfDay(selectedDate).toISOString();
        return db.gymLogs.where('loggedAt').between(s, e).toArray();
    }, [selectedDate]) ?? [];

    const weeklyVolume = useLiveQuery(async () => {
        const days = eachDayOfInterval({ start: subDays(new Date(), 6), end: new Date() });
        const data = await Promise.all(days.map(async day => {
            const s = startOfDay(day).toISOString(), e = endOfDay(day).toISOString();
            const logs = await db.gymLogs.where('loggedAt').between(s, e).toArray();
            let vol = 0;
            logs.forEach(l => {
                if (l.weightKg && l.sets && l.reps) vol += (l.weightKg * l.sets * l.reps);
                else if (l.durationMins) vol += (l.durationMins * 10);
                else if (l.distanceKm) vol += (l.distanceKm * 100);
            });
            return { dayLabel: format(day, 'EEE'), volume: vol };
        }));
        const maxVol = Math.max(100, ...data.map(d => d.volume));
        return data.map(d => ({ ...d, heightPct: Math.max(4, Math.min(100, (d.volume / maxVol) * 100)) }));
    }, []) ?? Array(7).fill({ dayLabel: '', volume: 0, heightPct: 4 });

    const nextWorkout = useLiveQuery(async () => {
        if (!user?.id) return null;
        const now = new Date();
        const s = now.toISOString();
        return db.workoutPlans.where('userId').equals(user.id).and(p => p.time > s).first();
    }, [user?.id]);

    const wellness = useLiveQuery(async () => {
        if (!user?.id) return null;
        const today = format(new Date(), 'yyyy-MM-dd');
        const logs = await db.healthMetrics.where('userId').equals(user.id).toArray();
        const todayLogs = logs.filter(l => l.loggedAt.startsWith(today));
        
        return {
            heartRate: todayLogs.find(l => l.type === 'heartRate')?.value || null,
            sleep: todayLogs.find(l => l.type === 'sleep')?.value || null,
            recovery: todayLogs.find(l => l.type === 'recovery')?.value || null,
        };
    }, [user?.id]);

    const stats = useLiveQuery(async () => {
        const today = new Date();
        const thisWeekLogs = await db.gymLogs.where('loggedAt').between(startOfDay(subDays(today, 6)).toISOString(), endOfDay(today).toISOString()).toArray();
        const lastWeekLogs = await db.gymLogs.where('loggedAt').between(startOfDay(subDays(today, 13)).toISOString(), endOfDay(subDays(today, 7)).toISOString()).toArray();

        const calcVol = logs => logs.reduce((acc, l) => {
            if (l.weightKg && l.sets && l.reps) return acc + (l.weightKg * l.sets * l.reps);
            if (l.durationMins) return acc + (l.durationMins * 10);
            if (l.distanceKm) return acc + (l.distanceKm * 100);
            return acc;
        }, 0);

        const thisVol = calcVol(thisWeekLogs);
        const lastVol = calcVol(lastWeekLogs);
        
        let percentChange = 0;
        if (lastVol > 0) percentChange = Math.round(((thisVol - lastVol) / lastVol) * 100);
        else if (thisVol > 0) percentChange = 100;

        const daysWorkedOut = new Set(thisWeekLogs.map(l => format(new Date(l.loggedAt), 'yyyy-MM-dd'))).size;
        const goalPct = Math.min(100, Math.round((daysWorkedOut / 4) * 100)); // Default goal: 4 days/week

        return { percentChange, goalPct };
    }, []) ?? { percentChange: 0, goalPct: 0 };

    const totalDayCals = gymLogs.reduce((acc, l) => {
        if (l.durationMins) return acc + (l.durationMins * 8);
        return acc + 150;
    }, 0);

    async function deleteLog(id) {
        await db.gymLogs.delete(id);
        toast('Entry removed');
    }

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', paddingBottom: 100 }}>
            {/* ─── Header ─── */}
            <header style={{
                padding: '52px 20px 16px',
                background: 'linear-gradient(180deg, rgba(126,217,158,0.05) 0%, transparent 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
                <div>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.14em', color: 'var(--text-muted)', marginBottom: 2 }}>Performance</p>
                    <h1 style={{ fontFamily: 'var(--font-headline)', fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>Gym Stats</h1>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <p style={{ fontFamily: 'var(--font-headline)', fontSize: 26, fontWeight: 800, color: 'var(--accent)' }}>{stats.goalPct}%</p>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>Weekly Goal</p>
                </div>
            </header>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: '0 20px 12px' }}>
                <button onClick={() => setSelectedDate(d => subDays(d, 1))} style={{ width: 32, height: 32, borderRadius: 99, background: 'var(--bg-card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_left</span>
                </button>
                <span style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, lineHeight: '32px' }}>{isToday ? 'Today' : format(selectedDate, 'EEE, d MMM')}</span>
                <button onClick={() => setSelectedDate(d => addDays(d, 1))} disabled={isToday} style={{ width: 32, height: 32, borderRadius: 99, background: 'var(--bg-card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', opacity: isToday ? 0.3 : 1 }}>
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_right</span>
                </button>
            </div>

            <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* ─── Workout Planner / Live ─── */}
                {nextWorkout && (
                    <section style={{
                        background: 'linear-gradient(135deg, rgba(126,217,158,0.15), rgba(126,217,158,0.02))',
                        border: '1px solid rgba(126,217,158,0.3)', borderRadius: 24, padding: '16px 20px',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        boxShadow: '0 8px 32px rgba(126,217,158,0.1)',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                            <div style={{ width: 44, height: 44, borderRadius: 14, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 16px rgba(126,217,158,0.4)' }}>
                                <span className="material-symbols-outlined" style={{ color: '#003921', fontSize: 24, fontWeight: 700 }}>exercise</span>
                            </div>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#ff4d4d', boxShadow: '0 0 8px #ff4d4d' }} />
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Next Workout • Live</p>
                                </div>
                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 18, color: 'var(--text-primary)' }}>{nextWorkout.title}</p>
                            </div>
                        </div>
                        <span className="material-symbols-outlined" style={{ color: 'var(--text-muted)', fontSize: 20 }}>arrow_forward_ios</span>
                    </section>
                )}

                {/* ─── Wellness Metrics ─── */}
                {(wellness?.heartRate || wellness?.sleep || wellness?.recovery) && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 10 }}>
                        {wellness.heartRate && (
                            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 20, padding: '12px 14px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <span className="material-symbols-outlined" style={{ fontSize: 16, color: '#ff4d4d' }}>favorite</span>
                                    <span style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Live</span>
                                </div>
                                <p style={{ fontFamily: 'var(--font-headline)', fontSize: 12, color: 'var(--text-muted)' }}>Heart Rate</p>
                                <p style={{ fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>{wellness.heartRate} <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)' }}>bpm</span></p>
                            </div>
                        )}
                        {wellness.sleep && (
                            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 20, padding: '12px 14px' }}>
                                <span className="material-symbols-outlined" style={{ fontSize: 16, color: '#b794f4', marginBottom: 4 }}>bedtime</span>
                                <p style={{ fontFamily: 'var(--font-headline)', fontSize: 12, color: 'var(--text-muted)' }}>Sleep Quality</p>
                                <p style={{ fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>{wellness.sleep} <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)' }}>%</span></p>
                            </div>
                        )}
                        {wellness.recovery && (
                            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 20, padding: '12px 14px' }}>
                                <span className="material-symbols-outlined" style={{ fontSize: 16, color: 'var(--accent)', marginBottom: 4 }}>verified</span>
                                <p style={{ fontFamily: 'var(--font-headline)', fontSize: 12, color: 'var(--text-muted)' }}>Recovery</p>
                                <p style={{ fontFamily: 'var(--font-headline)', fontSize: 14, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>{wellness.recovery}</p>
                            </div>
                        )}
                    </div>
                )}

                {/* ─── Volume Chart ─── */}
                {weeklyVolume.some(v => v.volume > 0) && (
                    <section style={{
                        background: 'var(--bg-card)', backdropFilter: 'blur(24px)', border: '1px solid var(--border)',
                        borderRadius: 28, padding: '20px 20px', boxShadow: 'var(--shadow-glow)', position: 'relative', overflow: 'hidden',
                    }}>
                        <div style={{ position: 'absolute', bottom: -30, right: -30, width: 120, height: 120, background: 'var(--accent)', borderRadius: '50%', filter: 'blur(80px)', opacity: 0.07 }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                            <div>
                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>Weightlifting Volume</p>
                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>Last 7 days (kg)</p>
                            </div>
                            {stats.percentChange !== 0 && (
                                <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, color: stats.percentChange > 0 ? 'var(--accent)' : 'var(--text-muted)', background: stats.percentChange > 0 ? 'rgba(126,217,158,0.1)' : 'rgba(255,255,255,0.05)', padding: '4px 10px', borderRadius: 99, border: stats.percentChange > 0 ? '1px solid rgba(126,217,158,0.2)' : '1px solid var(--border)' }}>
                                    {stats.percentChange > 0 ? '+' : ''}{stats.percentChange}% vs LW
                                </span>
                            )}
                        </div>

                        {/* Bar chart */}
                        <div style={{ height: 120, display: 'flex', alignItems: 'flex-end', gap: 6, position: 'relative' }}>
                            {weeklyVolume.map((w, i) => (
                                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                                    {i === weeklyVolume.length - 1 && w.volume > 0 && (
                                        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-label)', marginBottom: 2 }}>
                                            {(w.volume / 1000).toFixed(1)}k
                                        </div>
                                    )}
                                    <div style={{
                                        width: '100%', height: `${w.heightPct}%`, borderRadius: '6px 6px 3px 3px',
                                        background: i === weeklyVolume.length - 1
                                            ? 'linear-gradient(180deg, #7ed99e, #47a26b)'
                                            : 'rgba(126,217,158,0.15)',
                                        boxShadow: (i === weeklyVolume.length - 1 && w.volume > 0) ? '0 0 16px rgba(126,217,158,0.3)' : 'none',
                                        transition: 'height 0.8s cubic-bezier(0.4,0,0.2,1)',
                                    }} />
                                    <span style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', color: i === weeklyVolume.length - 1 ? 'var(--accent)' : 'var(--text-muted)' }}>
                                        {w.dayLabel}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                )}



                {/* ─── Today's Logs ─── */}
                <section>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.12em', color: 'var(--text-muted)', marginBottom: 10 }}>
                        Recent Activity
                    </p>
                    {gymLogs.length === 0 ? (
                        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 22, padding: 28, textAlign: 'center' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: 36, color: 'var(--text-muted)', opacity: 0.4, display: 'block', marginBottom: 10 }}>fitness_center</span>
                            <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 15, color: 'var(--text-secondary)' }}>No workouts logged</p>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Tap + to log your session</p>
                            <button onClick={() => setShowAddModal(true)} style={{ marginTop: 14, padding: '8px 20px', borderRadius: 14, background: 'rgba(126,217,158,0.1)', color: 'var(--accent)', fontWeight: 700, fontSize: 13, border: '1px solid rgba(126,217,158,0.2)', fontFamily: 'var(--font-label)' }}>
                                Log Session
                            </button>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {gymLogs.map(log => (
                                <div key={log.id} style={{
                                    background: 'var(--bg-card)', backdropFilter: 'blur(20px)', border: '1px solid var(--border)',
                                    borderRadius: 20, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14,
                                    position: 'relative', overflow: 'hidden',
                                }}>
                                    <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(126,217,158,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                                        {log.imageUrl ? (
                                            <img src={log.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            <span className="material-symbols-outlined" style={{ fontSize: 24, color: 'var(--accent)' }}>
                                                {getExIcon(log.category)}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ flex: 1, position: 'relative' }}>
                                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.exerciseName}</p>
                                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                                            {format(new Date(log.loggedAt), 'HH:mm')}
                                            {log.durationMins ? ` • ${log.durationMins}m` : ''}
                                            {log.sets ? ` • ${log.sets} sets` : ''}
                                            {log.reps ? ` × ${log.reps}` : ''}
                                        </p>
                                    </div>
                                    <div style={{ textAlign: 'right', flexShrink: 0, position: 'relative' }}>
                                        {log.weightKg ? (
                                            <>
                                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 16, color: 'var(--accent)' }}>{log.weightKg * log.sets * log.reps}</p>
                                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>kg vol</p>
                                            </>
                                        ) : log.distanceKm ? (
                                            <>
                                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 16, color: 'var(--accent)' }}>{log.distanceKm}</p>
                                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>km</p>
                                            </>
                                        ) : (
                                            <>
                                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 16, color: 'var(--accent)' }}>{(log.sets || 0) * (log.reps || 0)}</p>
                                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>reps</p>
                                            </>
                                        )}
                                        <button onClick={() => deleteLog(log.id)} style={{ marginTop: 4, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                            <span className="material-symbols-outlined" style={{ fontSize: 14 }}>delete</span>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                </section>

                {/* ─── Metabolic Ring ─── */}
                <section style={{ background: 'var(--bg-card)', backdropFilter: 'blur(24px)', border: '1px solid var(--border)', borderRadius: 28, padding: '24px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: -40, right: -40, width: 140, height: 140, background: 'var(--accent)', borderRadius: '50%', filter: 'blur(80px)', opacity: 0.07 }} />
                    <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 16, color: 'var(--text-primary)', textAlign: 'center' }}>Daily Metabolic Intensity</p>
                    <div style={{ position: 'relative', width: 160, height: 160 }}>
                        <svg width="160" height="160" style={{ transform: 'rotate(-90deg)', filter: 'drop-shadow(0 0 8px rgba(126,217,158,0.2))' }}>
                            <circle cx="80" cy="80" fill="none" r="65" stroke="rgba(126,217,158,0.08)" strokeWidth="12" />
                            <defs>
                                <linearGradient id="metaRing" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#7ed99e" />
                                    <stop offset="100%" stopColor="#5ddda1" />
                                </linearGradient>
                            </defs>
                            <circle cx="80" cy="80" fill="none" r="65" stroke="url(#metaRing)" strokeWidth="12" strokeLinecap="round"
                                strokeDasharray="408.4"
                                strokeDashoffset={408.4 - (408.4 * Math.min(totalDayCals / 1200, 1))}
                                style={{ transition: 'stroke-dashoffset 1.5s ease' }}
                            />
                        </svg>
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                            <span style={{ fontFamily: 'var(--font-headline)', fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>{totalDayCals}</span>
                            <span style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '.1em' }}>kcal burned</span>
                        </div>
                    </div>
                </section>
            </main>

            {/* FAB */}
            <button onClick={() => setShowAddModal(true)} style={{
                position: 'fixed', bottom: 90, right: 18, width: 52, height: 52, borderRadius: 18,
                background: 'var(--accent)', color: '#003921', display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 0 24px rgba(126,217,158,0.4)', zIndex: 90,
            }}>
                <span className="material-symbols-outlined" style={{ fontSize: 28, fontVariationSettings: "'wght' 700" }}>add</span>
            </button>

            {showAddModal && <AddExerciseModal selectedDate={selectedDate} onClose={() => setShowAddModal(false)} user={user} />}
        </div>
    );
}

// ─── Add Exercise Modal ───────────────────────────────────────────────────────
function AddExerciseModal({ selectedDate, onClose, user }) {
    const [catFilter, setCatFilter] = useState('All');
    const [search, setSearch] = useState('');
    const [selectedEx, setSelectedEx] = useState(null);
    const [sets, setSets] = useState('');
    const [reps, setReps] = useState('');
    const [weight, setWeight] = useState('');
    const [duration, setDuration] = useState('');
    const [distance, setDistance] = useState('');
    const [notes, setNotes] = useState('');
    const [customImage, setCustomImage] = useState('');
    const [time, setTime] = useState(format(new Date(), 'HH:mm'));

    const exercises = useLiveQuery(() => db.exerciseDictionary.toArray());

    const filtered = useMemo(() => {
        if (!exercises) return [];
        const q = search.toLowerCase();
        return exercises.filter(e =>
            (catFilter === 'All' || e.category === catFilter) && e.name.toLowerCase().includes(q)
        );
    }, [exercises, catFilter, search]);

    function selectExercise(ex) {
        setSelectedEx(ex);
        setCustomImage(ex.imageUrl || '');
    }

    async function handleImportJSON() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                const text = await file.text();
                const data = JSON.parse(text);
                const items = Array.isArray(data) ? data : (data.exerciseDictionary || []);
                if (items.length === 0) { toast.error('No items found in JSON'); return; }

                let updated = 0;
                let added = 0;

                for (const item of items) {
                    const existing = await db.exerciseDictionary.where('name').equals(item.name).first();
                    if (existing) {
                        await db.exerciseDictionary.update(existing.id, { ...item, id: existing.id });
                        updated++;
                    } else {
                        const { id, ...rest } = item;
                        await db.exerciseDictionary.add(rest);
                        added++;
                    }
                }
                toast.success(`Import complete! Added ${added}, Updated ${updated} items.`);
            } catch (err) {
                toast.error('Invalid JSON file');
                console.error(err);
            }
        };
        input.click();
    }

    async function logExercise() {
        if (!selectedEx || selectedEx.isNewCustom || selectedEx.isEditing) { toast.error('Select an exercise'); return; }
        if (!user) { toast.error('Set up your profile first'); return; }
        const [hh, mm] = time.split(':').map(Number);
        const loggedAt = new Date(selectedDate);
        loggedAt.setHours(hh, mm, 0, 0);
        await db.gymLogs.add({
            userId: user.id, exerciseId: selectedEx.id, exerciseName: selectedEx.name, category: selectedEx.category,
            sets: sets ? Number(sets) : null, reps: reps ? Number(reps) : null,
            weightKg: weight ? Number(weight) : null, durationMins: duration ? Number(duration) : null,
            distanceKm: distance ? Number(distance) : null, notes: notes || null,
            imageUrl: customImage || selectedEx.imageUrl || null, loggedAt: loggedAt.toISOString(),
        });
        toast.success(`${selectedEx.name} logged! 💪`);
        onClose();
    }

    return (
        <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            <div onClick={e => e.stopPropagation()} style={{
                background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0',
                width: '100%', maxWidth: 480, height: '90vh', display: 'flex', flexDirection: 'column',
                boxShadow: '0 -8px 40px rgba(0,0,0,0.6)',
            }}>
                <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                    <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)' }} />
                    <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>Log Exercise</h3>
                    <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: 99, background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                        <span className="material-symbols-outlined" style={{ fontSize: 16 }}>close</span>
                    </button>
                </div>

                <div style={{ flex: 1, overflowY: 'auto' }}>
                    {!selectedEx ? (
                        <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {/* Category Tabs */}
                            <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
                                {CATEGORIES.map(c => (
                                    <button key={c} onClick={() => setCatFilter(c)} style={{
                                        padding: '6px 14px', borderRadius: 99, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', fontFamily: 'var(--font-label)',
                                        background: catFilter === c ? 'rgba(126,217,158,0.12)' : 'var(--bg-input)',
                                        color: catFilter === c ? 'var(--accent)' : 'var(--text-muted)',
                                        border: catFilter === c ? '1px solid rgba(126,217,158,0.3)' : '1px solid transparent',
                                    }}>{c}</button>
                                ))}
                            </div>
                            <div style={{ display: 'flex', gap: 10 }}>
                                <div style={{ position: 'relative', flex: 1 }}>
                                    <span className="material-symbols-outlined" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: 18 }}>search</span>
                                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search exercises..." autoFocus
                                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 16, padding: '12px 14px 12px 40px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }} />
                                </div>
                                <button onClick={handleImportJSON} style={{
                                    width: 44, height: 44, borderRadius: 16, background: 'var(--bg-input)', border: '1px solid var(--border)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)', flexShrink: 0
                                }}>
                                    <span className="material-symbols-outlined" style={{ fontSize: 20 }}>upload_file</span>
                                </button>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {filtered.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '28px 0' }}>
                                        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>{search ? `No results for "${search}"` : 'No exercises found'}</p>
                                        {search && (
                                            <button onClick={() => setSelectedEx({ isNewCustom: true, name: search, category: catFilter === 'All' ? 'Strength' : catFilter, trackingType: 'weighted' })} style={{ padding: '10px 20px', borderRadius: 14, background: 'rgba(126,217,158,0.1)', color: 'var(--accent)', fontWeight: 700, fontSize: 13, border: '1px solid rgba(126,217,158,0.25)', fontFamily: 'var(--font-label)' }}>
                                                + Create Custom Exercise
                                            </button>
                                        )}
                                    </div>
                                ) : filtered.map(ex => (
                                    <div key={ex.id} style={{ display: 'flex', gap: 6 }}>
                                        <button onClick={() => selectExercise(ex)} style={{
                                            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
                                            background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 18, textAlign: 'left', flex: 1, minWidth: 0
                                        }}>
                                            <div style={{ width: 44, height: 44, borderRadius: 14, overflow: 'hidden', flexShrink: 0, background: 'rgba(126,217,158,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)' }}>
                                                <span className="material-symbols-outlined" style={{ fontSize: 22, color: 'var(--accent)', opacity: 0.9 }}>
                                                    {ex.iconId || getFallbackIcon(ex.category)}
                                                </span>
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex.name}</p>
                                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{ex.category} • {ex.trackingType}</p>
                                            </div>
                                        </button>
                                        <button onClick={() => setSelectedEx({ ...ex, isEditing: true })} style={{
                                            width: 44, height: 44, borderRadius: 16, background: 'rgba(126,217,158,0.05)', border: '1px solid rgba(126,217,158,0.1)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', flexShrink: 0
                                        }}>
                                            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (selectedEx.isNewCustom || selectedEx.isEditing) ? (
                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <h4 style={{ fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
                                {selectedEx.isEditing ? 'Edit Dictionary Item' : 'Create Custom Exercise'}
                            </h4>
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Exercise Name</label>
                                <input value={selectedEx.name} onChange={e => setSelectedEx({ ...selectedEx, name: e.target.value })}
                                    style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                {[
                                    { label: 'Category', key: 'category', opts: ['Strength', 'Cardio', 'Bodyweight'] },
                                    { label: 'Tracking Type', key: 'trackingType', opts: ['weighted', 'reps', 'cardio', 'duration'] },
                                ].map(({ label, key, opts }) => (
                                    <div key={key}>
                                        <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>{label}</label>
                                        <select value={selectedEx[key]} onChange={e => setSelectedEx({ ...selectedEx, [key]: e.target.value })}
                                            style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', fontFamily: 'var(--font-label)', fontSize: 12, color: 'var(--text-primary)', outline: 'none', appearance: 'none' }}>
                                            {opts.map(o => <option key={o} value={o}>{o}</option>)}
                                        </select>
                                    </div>
                                ))}
                            </div>
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Image URL (optional)</label>
                                <input value={selectedEx.imageUrl || ''} onChange={e => setSelectedEx({ ...selectedEx, imageUrl: e.target.value })} placeholder="https://..."
                                    style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 14px', fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-primary)', outline: 'none' }} />
                            </div>
                            <div style={{ display: 'flex', gap: 10, paddingBottom: 16 }}>
                                <button onClick={() => setSelectedEx(null)} style={{ flex: 1, padding: '14px', borderRadius: 16, background: 'var(--bg-input)', color: 'var(--text-secondary)', fontFamily: 'var(--font-headline)', fontWeight: 700 }}>Cancel</button>
                                <button onClick={async () => {
                                    if (!selectedEx.name) { toast.error('Name required'); return; }
                                    const updatedData = {
                                        name: selectedEx.name,
                                        category: selectedEx.category,
                                        trackingType: selectedEx.trackingType,
                                        imageUrl: selectedEx.imageUrl || null
                                    };

                                    if (selectedEx.isEditing) {
                                        await db.exerciseDictionary.update(selectedEx.id, updatedData);
                                        toast.success('Exercise updated!');
                                    } else {
                                        const id = await db.exerciseDictionary.add(updatedData);
                                        setSelectedEx({ id, ...updatedData });
                                        toast.success('Custom exercise saved!');
                                    }
                                    setSelectedEx(null);
                                }} style={{ flex: 2, padding: '14px', borderRadius: 16, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800 }}>
                                    {selectedEx.isEditing ? 'Update Dictionary' : 'Save to Dictionary'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <div style={{ display: 'flex', gap: 14, padding: 16, background: 'rgba(126,217,158,0.06)', borderRadius: 20, border: '1px solid rgba(126,217,158,0.2)' }}>
                                <div style={{ width: 60, height: 60, borderRadius: 16, overflow: 'hidden', flexShrink: 0, background: 'rgba(126,217,158,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(126,217,158,0.2)' }}>
                                    <span className="material-symbols-outlined" style={{ fontSize: 32, color: 'var(--accent)' }}>
                                        {selectedEx.iconId || getFallbackIcon(selectedEx.category)}
                                    </span>
                                </div>
                                <div>
                                    <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 16, color: 'var(--text-primary)' }}>{selectedEx.name}</p>
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--accent)', fontWeight: 600, marginTop: 2 }}>{selectedEx.category} • {selectedEx.trackingType}</p>
                                </div>
                            </div>

                            {/* Inputs based on trackingType */}
                            {(selectedEx.trackingType === 'cardio') && (
                                <div style={{ display: 'flex', gap: 10 }}>
                                    {[{ label: 'Duration (min)', val: duration, set: setDuration }, { label: 'Distance (km)', val: distance, set: setDistance }].map(({ label, val, set }) => (
                                        <div key={label} style={{ flex: 1 }}>
                                            <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>{label}</label>
                                            <input type="number" value={val} onChange={e => set(e.target.value)} placeholder="0"
                                                style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 700, color: 'var(--accent)', outline: 'none', textAlign: 'center' }} />
                                        </div>
                                    ))}
                                </div>
                            )}
                            {(selectedEx.trackingType === 'weighted' || selectedEx.trackingType === 'reps') && (
                                <>
                                    <div style={{ display: 'flex', gap: 10 }}>
                                        {[{ label: 'Sets', val: sets, set: setSets }, { label: 'Reps', val: reps, set: setReps }].map(({ label, val, set }) => (
                                            <div key={label} style={{ flex: 1 }}>
                                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>{label}</label>
                                                <input type="number" value={val} onChange={e => set(e.target.value)} placeholder="0"
                                                    style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: 'var(--accent)', outline: 'none', textAlign: 'center' }} />
                                            </div>
                                        ))}
                                    </div>
                                    {selectedEx.trackingType === 'weighted' && (
                                        <div>
                                            <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Weight (kg)</label>
                                            <input type="number" value={weight} onChange={e => setWeight(e.target.value)} placeholder="0"
                                                style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '14px', fontFamily: 'var(--font-headline)', fontSize: 24, fontWeight: 800, color: 'var(--accent)', outline: 'none', textAlign: 'center' }} />
                                        </div>
                                    )}
                                </>
                            )}
                            {selectedEx.trackingType === 'duration' && (
                                <div>
                                    <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Duration (sec)</label>
                                    <input type="number" value={duration} onChange={e => setDuration(e.target.value)} placeholder="60"
                                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '14px', fontFamily: 'var(--font-headline)', fontSize: 24, fontWeight: 800, color: 'var(--accent)', outline: 'none', textAlign: 'center' }} />
                                </div>
                            )}

                            <div style={{ display: 'flex', gap: 10 }}>
                                <div style={{ flex: 1 }}>
                                    <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Time</label>
                                    <input type="time" value={time} onChange={e => setTime(e.target.value)}
                                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }} />
                                </div>
                            </div>
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Notes / Custom Image URL</label>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notes (e.g. PR today!)"
                                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', fontFamily: 'var(--font-label)', fontSize: 13, color: 'var(--text-primary)', outline: 'none' }} />
                                    <input value={customImage} onChange={e => setCustomImage(e.target.value)} placeholder="Custom image URL (https://...)"
                                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--accent)', outline: 'none' }} />
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: 10, paddingBottom: 16 }}>
                                <button onClick={() => setSelectedEx(null)} style={{ flex: 1, padding: '14px', borderRadius: 16, background: 'var(--bg-input)', color: 'var(--text-secondary)', fontFamily: 'var(--font-headline)', fontWeight: 700 }}>Back</button>
                                <button onClick={logExercise} style={{ flex: 2, padding: '14px', borderRadius: 16, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800, boxShadow: '0 0 20px rgba(126,217,158,0.3)' }}>
                                    Log Exercise
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
