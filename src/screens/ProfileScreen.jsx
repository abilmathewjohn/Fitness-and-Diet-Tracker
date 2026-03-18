import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, subDays } from 'date-fns';
import { db } from '../db/db';
import { useTheme } from '../context/ThemeContext';
import { AreaChart, Area, XAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];
const ACTIVITY_LEVELS = ['Sedentary', 'Light', 'Moderate', 'Active', 'Very Active', 'Elite Athlete'];

function calcBMI(weight, heightCm) {
    if (!weight || !heightCm) return null;
    const h = heightCm / 100;
    return (weight / (h * h)).toFixed(1);
}

function bmiLabel(bmi) {
    if (!bmi) return { label: 'N/A', color: 'var(--text-muted)' };
    const b = parseFloat(bmi);
    if (b < 18.5) return { label: 'Underweight', color: '#38bdf8' };
    if (b < 25) return { label: 'Healthy', color: '#7ed99e' };
    if (b < 30) return { label: 'Overweight', color: '#fbbf24' };
    return { label: 'Obese', color: '#f87171' };
}

export default function ProfileScreen() {
    const { theme, toggle: toggleTheme } = useTheme();
    const navigate = useNavigate();
    const [chartDays, setChartDays] = useState(30);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showWeightModal, setShowWeightModal] = useState(false);
    const [newWeight, setNewWeight] = useState('');
    const [newWeightNote, setNewWeightNote] = useState('');

    const user = useLiveQuery(() => db.users.toCollection().first());

    const weightHistory = useLiveQuery(() => {
        const since = subDays(new Date(), chartDays);
        return db.weightLogs.where('loggedAt').above(since.toISOString()).sortBy('loggedAt');
    }, [chartDays]) ?? [];

    const latestWeight = weightHistory.length ? weightHistory[weightHistory.length - 1].weight : (user?.weightKg || null);
    const initialWeight = weightHistory.length ? weightHistory[0].weight : latestWeight;
    const weightDiff = latestWeight && initialWeight ? (latestWeight - initialWeight).toFixed(1) : 0;

    const bmi = calcBMI(latestWeight, user?.heightCm);
    const bmiInfo = bmiLabel(bmi);
    const bmiPct = bmi ? Math.max(2, Math.min(98, ((parseFloat(bmi) - 14) / (40 - 14)) * 100)) : 50;

    const chartData = weightHistory.map(w => ({
        date: format(new Date(w.loggedAt), 'd MMM'),
        weight: w.weight,
    }));

    async function saveProfile(formData) {
        if (user) {
            await db.users.update(user.id, formData);
        } else {
            await db.users.add({ ...formData, createdAt: new Date().toISOString() });
        }
        toast.success('Profile updated!');
        setShowEditModal(false);
    }

    async function logWeight() {
        if (!newWeight || isNaN(Number(newWeight))) { toast.error('Enter a valid weight'); return; }
        if (!user) { toast.error('Set up your profile first'); return; }
        await db.weightLogs.add({ userId: user.id, weight: Number(newWeight), notes: newWeightNote, loggedAt: new Date().toISOString() });
        // Update user's current weight as well
        await db.users.update(user.id, { weightKg: Number(newWeight) });
        toast.success('Weight logged!');
        setNewWeight('');
        setNewWeightNote('');
        setShowWeightModal(false);
    }

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', paddingBottom: 100 }}>
            {/* ─── Header ─── */}
            <header style={{
                padding: '52px 20px 24px',
                background: 'linear-gradient(180deg, rgba(126,217,158,0.06) 0%, transparent 100%)',
                position: 'relative',
            }}>
                {/* Edit button */}
                <button onClick={() => setShowEditModal(true)} style={{
                    position: 'absolute', top: 52, right: 20, width: 38, height: 38, borderRadius: 12,
                    background: 'var(--bg-card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)',
                }}>
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
                </button>

                {/* Avatar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
                    <div style={{
                        width: 76, height: 76, borderRadius: 24,
                        background: user?.profileImage ? `url(${user.profileImage})` : 'linear-gradient(135deg, rgba(126,217,158,0.2), rgba(126,217,158,0.05))',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        border: '1px solid rgba(126,217,158,0.3)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 0 24px rgba(126,217,158,0.15)',
                        fontSize: 32,
                        overflow: 'hidden',
                    }}>
                        {!user?.profileImage && (user?.name?.[0] ? user.name[0].toUpperCase() : '👤')}
                    </div>
                    <div>
                        <h1 style={{ fontFamily: 'var(--font-headline)', fontSize: 26, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)', lineHeight: 1.2 }}>
                            {user?.name || 'Set Up Profile'}
                        </h1>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                            {user?.gender || 'N/A'} • {user?.age ? `${user.age} yrs` : 'Age N/A'} • {user?.heightCm ? `${user.heightCm} cm` : 'Height N/A'}
                        </p>
                    </div>
                </div>

                {/* Quick stats */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                    {[
                        { label: 'Current', val: latestWeight ? `${latestWeight} kg` : 'N/A', color: 'var(--accent)' },
                        { label: 'BMI', val: bmi || 'N/A', color: bmiInfo.color },
                        { label: 'Change', val: weightDiff > 0 ? `+${weightDiff}` : weightDiff, color: weightDiff <= 0 ? '#7ed99e' : '#f87171' },
                    ].map(s => (
                        <div key={s.label} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 18, padding: '14px 12px', textAlign: 'center', backdropFilter: 'blur(20px)' }}>
                            <p style={{ fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: s.color, letterSpacing: '-0.02em' }}>{s.val}</p>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', marginTop: 3 }}>{s.label}</p>
                        </div>
                    ))}
                </div>
            </header>

            <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* ─── BMI Slider ─── */}
                {bmi && (
                    <section style={{ background: 'var(--bg-card)', backdropFilter: 'blur(24px)', border: '1px solid var(--border)', borderRadius: 24, padding: '20px 18px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                            <div>
                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)' }}>Body Mass Index</p>
                                <p style={{ fontFamily: 'var(--font-headline)', fontSize: 28, fontWeight: 800, color: bmiInfo.color, letterSpacing: '-0.03em' }}>{bmi}</p>
                            </div>
                            <div style={{ background: `${bmiInfo.color}18`, border: `1px solid ${bmiInfo.color}30`, borderRadius: 99, padding: '6px 14px' }}>
                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, fontWeight: 700, color: bmiInfo.color }}>{bmiInfo.label}</p>
                            </div>
                        </div>

                        {/* BMI Bar */}
                        <div style={{ position: 'relative', height: 8, borderRadius: 99, background: 'linear-gradient(90deg, #38bdf8 0%, #7ed99e 33%, #fbbf24 66%, #f87171 100%)', marginBottom: 6 }}>
                            <div style={{
                                position: 'absolute', top: '50%', left: `${bmiPct}%`,
                                transform: 'translate(-50%, -50%)',
                                width: 16, height: 16, borderRadius: '50%', background: bmiInfo.color,
                                border: '2px solid rgba(255,255,255,0.8)', boxShadow: `0 0 8px ${bmiInfo.color}`,
                                transition: 'left 1s ease-in-out',
                            }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            {['18.5', '25', '30', '35'].map(l => (
                                <span key={l} style={{ fontFamily: 'var(--font-label)', fontSize: 8, fontWeight: 600, color: 'var(--text-muted)' }}>{l}</span>
                            ))}
                        </div>
                    </section>
                )}

                {/* ─── Body Composition ─── */}
                <section style={{ background: 'var(--bg-card)', backdropFilter: 'blur(24px)', border: '1px solid var(--border)', borderRadius: 24, padding: '18px 18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>Vital Metrics</p>
                        <button onClick={() => setShowWeightModal(true)} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 99, fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, background: 'rgba(126,217,158,0.1)', color: 'var(--accent)', border: '1px solid rgba(126,217,158,0.25)' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: 12 }}>add</span>Log Weight
                        </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        {[
                            { label: 'Height', val: user?.heightCm ? `${user.heightCm} cm` : '--', icon: 'height', color: '#60a5fa' },
                            { label: 'Weight', val: latestWeight ? `${latestWeight} kg` : '--', icon: 'monitor_weight', color: '#7ed99e' },
                            { label: 'Age', val: user?.age ? `${user.age} yrs` : '--', icon: 'cake', color: '#a78bfa' },
                            { label: 'Activity', val: user?.activityLevel || 'Moderate', icon: 'directions_run', color: '#fbbf24' },
                        ].map(m => (
                            <div key={m.label} style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 16, padding: '12px 14px' }}>
                                <div style={{ width: 34, height: 34, borderRadius: 11, background: `${m.color}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <span className="material-symbols-outlined" style={{ color: m.color, fontSize: 17, fontVariationSettings: "'FILL' 1" }}>{m.icon}</span>
                                </div>
                                <div>
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text-muted)' }}>{m.label}</p>
                                    <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 15, color: 'var(--text-primary)' }}>{m.val}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* ─── Weight Chart ─── */}
                {chartData.length > 1 && (
                    <section style={{ background: 'var(--bg-card)', backdropFilter: 'blur(24px)', border: '1px solid var(--border)', borderRadius: 24, padding: '20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <div>
                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>Weight Trend</p>
                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', fontWeight: 500 }}>30 Day Performance</p>
                            </div>
                            <div style={{ display: 'flex', gap: 6 }}>
                                {[7, 30, 90].map(d => (
                                    <button key={d} onClick={() => setChartDays(d)} style={{
                                        padding: '4px 10px', borderRadius: 99, fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-label)',
                                        background: chartDays === d ? 'rgba(126,217,158,0.15)' : 'var(--bg-input)',
                                        color: chartDays === d ? 'var(--accent)' : 'var(--text-muted)',
                                        border: chartDays === d ? '1px solid rgba(126,217,158,0.3)' : '1px solid transparent',
                                    }}>{d}d</button>
                                ))}
                            </div>
                        </div>
                        <div style={{ height: 120 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData} margin={{ top: 5, right: 0, bottom: 0, left: 0 }}>
                                    <defs>
                                        <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#7ed99e" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#7ed99e" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#889489', fontFamily: 'var(--font-label)' }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12, color: 'var(--text-primary)' }} cursor={{ stroke: 'rgba(126,217,158,0.15)' }} />
                                    <Area type="monotone" dataKey="weight" stroke="#7ed99e" strokeWidth={2.5} fill="url(#wGrad)" dot={false} activeDot={{ r: 5, fill: '#7ed99e', stroke: '#0e0e0e', strokeWidth: 2 }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </section>
                )}

                {/* ─── Target Ambition ─── */}
                <section style={{ background: 'linear-gradient(135deg, rgba(126,217,158,0.08), rgba(167,139,250,0.05))', border: '1px solid rgba(126,217,158,0.15)', borderRadius: 24, padding: '22px 20px' }}>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.14em', color: 'var(--accent)', marginBottom: 6 }}>Target Ambition</p>
                    <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 18, color: 'var(--text-primary)', marginBottom: 4, letterSpacing: '-0.02em' }}>Progressive Overload.</p>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                        {user?.targetWeight ? `Current Goal: ${user.targetWeight} kg • Base Intake: ${user.targetCalories || 2000} kcal/day` : 'Set your fitness goals to unlock tailored AI insights and personalized budgets.'}
                    </p>
                    <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                        <button onClick={() => navigate('/settings')} style={{ flex: 1, padding: '12px', borderRadius: 16, background: 'rgba(255,255,255,0.05)', color: 'var(--text-primary)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 13, border: '1px solid var(--border)' }}>
                            Settings
                        </button>
                        <button onClick={() => setShowEditModal(true)} style={{ flex: 1, padding: '12px', borderRadius: 16, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 13 }}>
                            Update Profile
                        </button>
                    </div>
                </section>
            </main>

            {/* ─── Weight Modal ─── */}
            {showWeightModal && (
                <div onClick={() => setShowWeightModal(false)} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                    <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0', padding: '24px 20px 48px', width: '100%', maxWidth: 480 }}>
                        <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, margin: '0 auto 24px' }} />
                        <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 20 }}>Current Biometrics</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>Weight (kg)</label>
                                <input type="number" value={newWeight} onChange={e => setNewWeight(e.target.value)} placeholder="e.g. 72.5" autoFocus
                                    style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 16, padding: '18px', fontFamily: 'var(--font-headline)', fontSize: 32, fontWeight: 800, color: 'var(--accent)', outline: 'none', textAlign: 'center' }} />
                            </div>
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>Notes</label>
                                <input value={newWeightNote} onChange={e => setNewWeightNote(e.target.value)} placeholder="Optional session notes"
                                    style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 16, padding: '14px 18px', fontFamily: 'var(--font-label)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }} />
                            </div>
                            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                                <button onClick={() => setShowWeightModal(false)} style={{ flex: 1, padding: '16px', borderRadius: 18, background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)', fontFamily: 'var(--font-headline)', fontWeight: 700 }}>Cancel</button>
                                <button onClick={logWeight} style={{ flex: 2, padding: '16px', borderRadius: 18, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800, boxShadow: '0 0 20px rgba(126,217,158,0.3)' }}>Log & Update</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Edit Profile Modal ─── */}
            {showEditModal && <EditProfileModal user={user} onSave={saveProfile} onClose={() => setShowEditModal(false)} />}
        </div>
    );
}

function EditProfileModal({ user, onSave, onClose }) {
    const [form, setForm] = useState({
        name: user?.name || '', age: user?.age || '', gender: user?.gender || 'Male',
        heightCm: user?.heightCm || '', weightKg: user?.weightKg || '',
        activityLevel: user?.activityLevel || 'Moderate', targetWeight: user?.targetWeight || '',
        targetCalories: user?.targetCalories || 2000, dietaryGoal: user?.dietaryGoal || '',
        profileImage: user?.profileImage || null,
    });

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) { toast.error('Image too large (max 2MB)'); return; }
        
        const reader = new FileReader();
        reader.onloadend = () => {
            setForm({ ...form, profileImage: reader.result });
        };
        reader.readAsDataURL(file);
    };

    return (
        <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0', padding: '16px 20px 48px', width: '100%', maxWidth: 480, maxHeight: '92vh', overflowY: 'auto' }}>
                <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, margin: '0 auto 24px' }} />
                <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 24 }}>Sovereign Profile</h3>
                
                <div style={{ marginBottom: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                    <div style={{
                        width: 90, height: 90, borderRadius: 28,
                        background: form.profileImage ? `url(${form.profileImage})` : 'var(--bg-input)',
                        backgroundSize: 'cover', backgroundPosition: 'center',
                        border: '2px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        position: 'relative', overflow: 'hidden'
                    }}>
                        {!form.profileImage && <span className="material-symbols-outlined" style={{ fontSize: 36, color: 'var(--text-muted)' }}>person</span>}
                    </div>
                    <label style={{
                        padding: '8px 16px', borderRadius: 99, background: 'rgba(126,217,158,0.1)', color: 'var(--accent)',
                        fontFamily: 'var(--font-label)', fontSize: 12, fontWeight: 700, border: '1px solid rgba(126,217,158,0.2)', cursor: 'pointer'
                    }}>
                        {form.profileImage ? 'Change Photo' : 'Upload Photo'}
                        <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
                    </label>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                    {[
                        { label: 'Display Name', key: 'name', type: 'text', placeholder: 'e.g. Abil' },
                        { label: 'Age', key: 'age', type: 'number', placeholder: '27' },
                        { label: 'Height (cm)', key: 'heightCm', type: 'number', placeholder: '178' },
                        { label: 'Current Weight (kg)', key: 'weightKg', type: 'number', placeholder: '75.5' },
                        { label: 'Target Weight (kg)', key: 'targetWeight', type: 'number', placeholder: '70' },
                        { label: 'Daily Calorie Goal', key: 'targetCalories', type: 'number', placeholder: '2000' },
                    ].map(f => (
                        <div key={f.key}>
                            <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>{f.label}</label>
                            <input type={f.type} value={form[f.key]} placeholder={f.placeholder} onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                                style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 16, padding: '14px 18px', fontFamily: 'var(--font-headline)', fontSize: 16, color: 'var(--text-primary)', outline: 'none' }} />
                        </div>
                    ))}
                    <div>
                        <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>Biological Gender</label>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {GENDERS.map(g => (
                                <button key={g} onClick={() => setForm({ ...form, gender: g })} style={{
                                    padding: '10px 18px', borderRadius: 99, fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-label)',
                                    background: form.gender === g ? 'rgba(126,217,158,0.15)' : 'var(--bg-input)',
                                    color: form.gender === g ? 'var(--accent)' : 'var(--text-muted)',
                                    border: form.gender === g ? '1px solid rgba(126,217,158,0.3)' : '1px solid var(--border)',
                                    transition: 'all 0.2s ease',
                                }}>{g}</button>
                            ))}
                        </div>
                    </div>
                    <div>
                        <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>Daily Activity Level</label>
                        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8 }} className="hide-scrollbar">
                            {ACTIVITY_LEVELS.map(a => (
                                <button key={a} onClick={() => setForm({ ...form, activityLevel: a })} style={{
                                    padding: '10px 18px', borderRadius: 14, fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-label)', whiteSpace: 'nowrap',
                                    background: form.activityLevel === a ? 'rgba(126,217,158,0.15)' : 'var(--bg-input)',
                                    color: form.activityLevel === a ? 'var(--accent)' : 'var(--text-muted)',
                                    border: form.activityLevel === a ? '1px solid rgba(126,217,158,0.3)' : '1px solid var(--border)',
                                    transition: 'all 0.2s ease',
                                }}>{a}</button>
                            ))}
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
                        <button onClick={onClose} style={{ flex: 1, padding: '16px', borderRadius: 18, background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)', fontFamily: 'var(--font-headline)', fontWeight: 700 }}>Cancel</button>
                        <button onClick={() => onSave(form)} style={{ flex: 2, padding: '16px', borderRadius: 18, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800, boxShadow: '0 0 20px rgba(126,217,158,0.3)' }}>Commit Changes</button>
                    </div>
                </div>
            </div>
            <style>{`
                .hide-scrollbar::-webkit-scrollbar { display: none; }
                .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
            `}</style>
        </div>
    );
}
