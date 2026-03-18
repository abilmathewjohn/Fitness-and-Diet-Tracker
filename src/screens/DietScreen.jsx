import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, startOfDay, endOfDay, addDays, subDays, isSameDay } from 'date-fns';
import { db } from '../db/db';
import { useApp } from '../context/AppContext';
import toast from 'react-hot-toast';

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];

// Use Material Icons names instead of emojis
const MEAL_ICON = { Breakfast: 'light_mode', Lunch: 'restaurant', Snack: 'eco', Dinner: 'dark_mode' };
const MEAL_COLOR = {
    Breakfast: { bg: 'rgba(126,217,158,0.1)', border: 'rgba(126,217,158,0.25)', text: '#7ed99e' },
    Lunch: { bg: 'rgba(93,221,161,0.1)', border: 'rgba(93,221,161,0.25)', text: '#5ddda1' },
    Snack: { bg: 'rgba(251,191,36,0.1)', border: 'rgba(251,191,36,0.25)', text: '#fbbf24' },
    Dinner: { bg: 'rgba(255,180,165,0.1)', border: 'rgba(255,180,165,0.25)', text: '#ffb4a5' },
};

export default function DietScreen() {
    const { isVeg, selectedDate, setSelectedDate } = useApp();
    const [showAddModal, setShowAddModal] = useState(false);
    const [activeMealType, setActiveMealType] = useState('Breakfast');
    const [showWaterModal, setShowWaterModal] = useState(false);

    const user = useLiveQuery(async () => {
        const users = await db.users.toArray();
        return users[0] || { id: 1, name: 'HealthSync', targetCalories: 2000, waterGoalMl: 2000 };
    });

    const CALORIE_GOAL = user?.targetCalories || 2000;
    const WATER_GOAL_ML = user?.waterGoalMl || 2000;

    const isToday = isSameDay(selectedDate, new Date());

    const waterLogs = useLiveQuery(async () => {
        if (!user?.id) return [];
        const s = startOfDay(selectedDate).toISOString();
        const e = endOfDay(selectedDate).toISOString();
        return db.waterLogs.where('loggedAt').between(s, e).and(l => l.userId === user.id).toArray();
    }, [selectedDate, user?.id]) ?? [];

    const totalWaterMl = waterLogs.reduce((s, l) => s + (l.amountMl || 250), 0);

    const dietLogs = useLiveQuery(async () => {
        const s = startOfDay(selectedDate).toISOString();
        const e = endOfDay(selectedDate).toISOString();
        return db.dietLogs.where('loggedAt').between(s, e).toArray();
    }, [selectedDate]) ?? [];

    const totals = useMemo(() => dietLogs.reduce(
        (acc, l) => ({
            calories: acc.calories + (l.calories || 0),
            protein: acc.protein + (l.protein || 0),
            carbs: acc.carbs + (l.carbs || 0),
            fat: acc.fat + (l.fat || 0),
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
    ), [dietLogs]);

    const logsByMeal = useMemo(() => {
        const map = {};
        MEAL_TYPES.forEach(m => { map[m] = []; });
        dietLogs.forEach(l => { if (map[l.mealType]) map[l.mealType].push(l); });
        return map;
    }, [dietLogs]);

    async function removeWater(id) {
        if (id) await db.waterLogs.delete(id);
        else if (waterLogs.length > 0) await db.waterLogs.delete(waterLogs[waterLogs.length - 1].id);
    }

    async function addWaterFast(ml = 250) {
        if (!user) { toast.error('Set up profile first'); return; }
        await db.waterLogs.add({ userId: user.id, amountMl: ml, loggedAt: new Date().toISOString() });
        toast(`💧 ${ml}ml logged!`, { duration: 1200 });
    }

    async function deleteLog(id) {
        await db.dietLogs.delete(id);
        toast('Entry removed');
    }

    const waterPct = Math.min(totalWaterMl / WATER_GOAL_ML, 1);
    const calPct = Math.min(totals.calories / CALORIE_GOAL, 1);
    const R = 38; const C = 2 * Math.PI * R;

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', paddingBottom: 100 }}>
            {/* ─── Sticky Header ─── */}
            <header style={{
                position: 'sticky', top: 0, zIndex: 40,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '48px 20px 16px',
                background: 'rgba(14,14,14,0.85)',
                backdropFilter: 'blur(24px)',
                borderBottom: '1px solid var(--border)',
            }}>
                <div>
                    <h1 style={{ fontFamily: 'var(--font-headline)', fontSize: 24, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
                        Diet Ledger
                    </h1>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', fontWeight: 500, marginTop: 2 }}>
                        {format(selectedDate, 'EEEE, d MMM')}
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button onClick={() => setSelectedDate(d => subDays(d, 1))}
                        style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--bg-card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_left</span>
                    </button>
                    <button onClick={() => setSelectedDate(d => addDays(d, 1))} disabled={isToday}
                        style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--bg-card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', opacity: isToday ? 0.3 : 1 }}>
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_right</span>
                    </button>
                </div>
            </header>

            <main style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* ─── Calorie Ring + Macros ─── */}
                <section style={{
                    background: 'var(--bg-card)', backdropFilter: 'blur(24px)',
                    border: '1px solid var(--border)', borderRadius: 28,
                    padding: '20px', position: 'relative', overflow: 'hidden',
                    boxShadow: 'var(--shadow-glow)',
                }}>
                    <div style={{ position: 'absolute', top: -30, right: -30, width: 100, height: 100, background: 'var(--accent)', borderRadius: '50%', filter: 'blur(60px)', opacity: 0.08 }} />

                    <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                        {/* Ring */}
                        <div style={{ position: 'relative', flexShrink: 0 }}>
                            <svg width="96" height="96" viewBox="0 0 96 96" style={{ transform: 'rotate(-90deg)' }}>
                                <circle cx="48" cy="48" r={R} fill="none" stroke="rgba(126,217,158,0.08)" strokeWidth="8" />
                                <circle cx="48" cy="48" r={R} fill="none" stroke="#7ed99e" strokeWidth="8" strokeLinecap="round"
                                    strokeDasharray={C} strokeDashoffset={C - calPct * C}
                                    style={{ transition: 'stroke-dashoffset 1.2s ease', filter: 'drop-shadow(0 0 6px rgba(126,217,158,0.6))' }} />
                            </svg>
                            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                <span style={{ fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>{totals.calories}</span>
                                <span style={{ fontFamily: 'var(--font-label)', fontSize: 8, fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent)', letterSpacing: '.08em' }}>kcal</span>
                            </div>
                        </div>

                        {/* Stats */}
                        <div style={{ flex: 1 }}>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', marginBottom: 2 }}>Remaining</p>
                            <p style={{ fontFamily: 'var(--font-headline)', fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)', lineHeight: 1 }}>
                                {Math.max(0, CALORIE_GOAL - totals.calories)}
                            </p>
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--accent)', fontWeight: 600, marginBottom: 14 }}>of {CALORIE_GOAL} kcal goal</p>

                            <div style={{ display: 'flex', gap: 12 }}>
                                {[
                                    { label: 'P', val: totals.protein, color: '#60a5fa' },
                                    { label: 'C', val: totals.carbs, color: '#fbbf24' },
                                    { label: 'F', val: totals.fat, color: '#f87171' },
                                ].map(m => (
                                    <div key={m.label} style={{ textAlign: 'center' }}>
                                        <div style={{ fontFamily: 'var(--font-headline)', fontSize: 16, fontWeight: 800, color: m.color }}>{m.val}</div>
                                        <div style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>{m.label}g</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                {/* ─── Hydration ─── */}
                <section style={{
                    background: 'var(--bg-card)', backdropFilter: 'blur(24px)',
                    border: '1px solid var(--border)', borderRadius: 24, padding: '16px 18px',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ width: 36, height: 36, borderRadius: 12, background: 'rgba(56,189,248,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <span className="material-symbols-outlined" style={{ color: '#38bdf8', fontSize: 18, fontVariationSettings: "'FILL' 1" }}>water_drop</span>
                            </div>
                            <div>
                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>Hydration</p>
                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)' }}>{totalWaterMl / 1000}L of {WATER_GOAL_ML / 1000}L</p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                            {[250, 500, 1000].map(ml => (
                                <button key={ml} onClick={() => addWaterFast(ml)} style={{
                                    padding: '5px 10px', borderRadius: 99, fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-label)',
                                    background: 'rgba(56,189,248,0.1)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.2)',
                                }}>+{ml < 1000 ? `${ml}ml` : '1L'}</button>
                            ))}
                            <button onClick={() => setShowWaterModal(true)} style={{
                                width: 28, height: 28, borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)',
                            }}>
                                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>list</span>
                            </button>
                        </div>
                    </div>
                    <div style={{ height: 5, borderRadius: 999, background: 'rgba(56,189,248,0.08)' }}>
                        <div style={{ height: '100%', borderRadius: 999, background: 'linear-gradient(90deg,#38bdf8,#7dd3fc)', width: `${waterPct * 100}%`, transition: 'width 1s ease', boxShadow: '0 0 8px rgba(56,189,248,0.3)' }} />
                    </div>
                </section>

                {/* ─── Meals Timeline ─── */}
                <div>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.12em', color: 'var(--text-muted)', marginBottom: 10 }}>
                        Today's Meals
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {MEAL_TYPES.map(mealType => {
                            const entries = logsByMeal[mealType] || [];
                            const mc = MEAL_COLOR[mealType];
                            return (
                                <div key={mealType}>
                                    {/* Meal Section Header */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <span className="material-symbols-outlined" style={{ fontSize: 16, color: mc.text }}>{MEAL_ICON[mealType]}</span>
                                            <span style={{ fontFamily: 'var(--font-label)', fontSize: 11, fontWeight: 700, color: mc.text, textTransform: 'uppercase', letterSpacing: '.08em' }}>{mealType}</span>
                                            {entries.length > 0 && <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)' }}>
                                                {entries.reduce((s, l) => s + l.calories, 0)} kcal
                                            </span>}
                                        </div>
                                        <button onClick={() => { setActiveMealType(mealType); setShowAddModal(true); }}
                                            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 99, background: mc.bg, border: `1px solid ${mc.border}`, color: mc.text, fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-label)' }}>
                                            <span className="material-symbols-outlined" style={{ fontSize: 12 }}>add</span>
                                            Add
                                        </button>
                                    </div>

                                    {entries.length === 0 ? (
                                        <div style={{ padding: '14px 0', textAlign: 'center', borderRadius: 16, border: '1px dashed rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.01)' }}>
                                            <p style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-muted)' }}>No {mealType.toLowerCase()} logged</p>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                            {entries.map(entry => (
                                                <div key={entry.id} style={{
                                                    background: 'var(--bg-card)', backdropFilter: 'blur(20px)',
                                                    border: `1px solid ${mc.border}`, borderRadius: 18,
                                                    padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12,
                                                }}>
                                                    <div style={{ width: 46, height: 46, borderRadius: 14, background: mc.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0, overflow: 'hidden' }}>
                                                        {entry.imageUrl ? <img src={entry.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 14 }} /> : <span className="material-symbols-outlined" style={{ color: mc.text }}>restaurant</span>}
                                                    </div>
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.foodName}</p>
                                                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                                                            {entry.portionLabel} {entry.quantity > 1 ? `× ${entry.quantity}` : ''} • {format(new Date(entry.loggedAt), 'HH:mm')}
                                                        </p>
                                                    </div>
                                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 16, color: mc.text }}>{entry.calories}</p>
                                                        <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>kcal</p>
                                                        <button onClick={() => deleteLog(entry.id)} style={{ marginTop: 4, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                                            <span className="material-symbols-outlined" style={{ fontSize: 14 }}>delete</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </main>

            {/* FAB */}
            <button
                onClick={() => { setActiveMealType('Breakfast'); setShowAddModal(true); }}
                style={{
                    position: 'fixed', bottom: 90, right: 18, width: 52, height: 52, borderRadius: 18,
                    background: 'var(--accent)', color: '#003921', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 0 24px rgba(126,217,158,0.4)', zIndex: 90, transition: 'all 0.2s ease',
                }}>
                <span className="material-symbols-outlined" style={{ fontSize: 28, fontVariationSettings: "'wght' 700" }}>add</span>
            </button>

            {/* Water Logs Modal */}
            {showWaterModal && (
                <div onClick={() => setShowWaterModal(false)} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                    <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0', padding: '20px 20px 36px', width: '100%', maxWidth: 480, maxHeight: '75vh', overflowY: 'auto' }}>
                        <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, margin: '0 auto 20px' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>Hydration Log</h3>
                            <button onClick={() => setShowWaterModal(false)} style={{ width: 32, height: 32, borderRadius: 99, background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>close</span>
                            </button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
                            {waterLogs.length === 0
                                ? <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, padding: '20px 0' }}>No water logged today</p>
                                : waterLogs.map(log => (
                                    <div key={log.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-card)', padding: '12px 14px', borderRadius: 14, border: '1px solid var(--border)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <span className="material-symbols-outlined" style={{ color: '#38bdf8', fontVariationSettings: "'FILL' 1", fontSize: 18 }}>water_drop</span>
                                            <div>
                                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>{log.amountMl} ml</p>
                                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)' }}>{format(new Date(log.loggedAt), 'hh:mm a')}</p>
                                            </div>
                                        </div>
                                        <button onClick={() => removeWater(log.id)} style={{ color: 'var(--text-muted)' }}>
                                            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span>
                                        </button>
                                    </div>
                                ))}
                        </div>
                        <WaterAddForm selectedDate={selectedDate} user={user} onClose={() => setShowWaterModal(false)} />
                    </div>
                </div>
            )}

            {showAddModal && (
                <AddFoodModal isVeg={isVeg} initialMealType={activeMealType} selectedDate={selectedDate} onClose={() => setShowAddModal(false)} user={user} />
            )}
        </div>
    );
}

// ─── Water Add Form ───────────────────────────────────────────────────────────
function WaterAddForm({ selectedDate, user, onClose }) {
    const [amount, setAmount] = useState('250');
    const [time, setTime] = useState(format(new Date(), 'HH:mm'));

    async function submit() {
        if (!user) return;
        const [hh, mm] = time.split(':').map(Number);
        const loggedAt = new Date(selectedDate);
        loggedAt.setHours(hh, mm, 0, 0);
        await db.waterLogs.add({ userId: user.id, amountMl: parseInt(amount, 10), loggedAt: loggedAt.toISOString() });
        toast.success(`Logged ${amount}ml 💧`);
    }

    return (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10 }}>
                <div style={{ flex: 1 }}>
                    <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Amount (ml)</label>
                    <input type="number" value={amount} onChange={e => setAmount(e.target.value)}
                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px', fontFamily: 'var(--font-headline)', fontSize: 16, color: 'var(--text-primary)', outline: 'none' }} />
                </div>
                <div style={{ flex: 1 }}>
                    <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Time</label>
                    <input type="time" value={time} onChange={e => setTime(e.target.value)}
                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }} />
                </div>
            </div>
            <button onClick={submit} style={{ width: '100%', padding: '14px', borderRadius: 16, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 15, border: 'none' }}>
                Log Water
            </button>
        </div>
    );
}

// ─── Add Food Modal ───────────────────────────────────────────────────────────
function AddFoodModal({ isVeg, initialMealType, selectedDate, onClose, user }) {
    const [mealType, setMealType] = useState(initialMealType);
    const [search, setSearch] = useState('');
    const [selectedFood, setSelectedFood] = useState(null);
    const [quantity, setQuantity] = useState(1);
    const [notes, setNotes] = useState('');
    const [time, setTime] = useState(format(new Date(), 'HH:mm'));
    const [selectedUnit, setSelectedUnit] = useState('gram');
    const [vegFilter, setVegFilter] = useState(isVeg);
    const [catFilter, setCatFilter] = useState('All');

    // Helper to get available units for the selected food
    const availableUnits = useMemo(() => {
        if (!selectedFood) return [];
        const units = selectedFood.weights ? Object.keys(selectedFood.weights) : ['gram', 'serving'];
        // Ensure gram is always there if not present
        if (!units.includes('gram')) units.push('gram');
        return units;
    }, [selectedFood]);

    // Update selected unit when food changes
    useMemo(() => {
        if (selectedFood) {
            if (selectedFood.weights && selectedFood.weights.serving) {
                setSelectedUnit('serving');
            } else {
                setSelectedUnit('gram');
            }
        }
    }, [selectedFood?.id]);

    const foods = useLiveQuery(async () => {
        let items = await db.foodDictionary.toArray();
        if (vegFilter) items = items.filter(f => f.isVegetarian);
        return items;
    }, [vegFilter]);

    const filtered = useMemo(() => {
        if (!foods) return [];
        const q = search.toLowerCase();
        return foods.filter(f => {
            const matchSearch = !q || f.name.toLowerCase().includes(q) || (f.brand && f.brand.toLowerCase().includes(q)) || f.category.toLowerCase().includes(q);
            const matchCat = catFilter === 'All' || (catFilter === 'Combos' && f.isCombo) || (!f.isCombo && (f.brand === catFilter || f.category.startsWith(catFilter)));
            return matchSearch && matchCat;
        });
    }, [foods, search, catFilter]);

    async function logFood() {
        if (!selectedFood || selectedFood.isNewCustom || selectedFood.isEditing) { toast.error('Select a food item'); return; }
        if (!user) { toast.error('Set up your profile first'); return; }
        const [hh, mm] = time.split(':').map(Number);
        const loggedAt = new Date(selectedDate);
        loggedAt.setHours(hh, mm, 0, 0);

        // Unit weight (grams per 1 unit)
        const unitWeight = selectedFood.weights?.[selectedUnit] || (selectedUnit === 'gram' ? 1 : 100);
        const totalGrams = unitWeight * quantity;
        const multiplier = totalGrams / 100; // Nutritional data is per 100g in our dictionary

        await db.dietLogs.add({
            userId: user.id, foodId: selectedFood.id, foodName: selectedFood.name,
            brand: selectedFood.brand || null, isVegetarian: selectedFood.isVegetarian,
            isCombo: selectedFood.isCombo || false, emoji: selectedFood.emoji || '🍽️',
            imageUrl: selectedFood.imageUrl || null, quantity,
            calories: Math.round(selectedFood.calories * multiplier),
            protein: Number(((selectedFood.protein || 0) * multiplier).toFixed(1)),
            carbs: Number(((selectedFood.carbs || 0) * multiplier).toFixed(1)),
            fat: Number(((selectedFood.fat || 0) * multiplier).toFixed(1)),
            fiber: Number(((selectedFood.fiber || 0) * multiplier).toFixed(1)),
            portionLabel: `${quantity} ${selectedUnit}`,
            mealType, notes: notes || null, photoUri: null, loggedAt: loggedAt.toISOString(),
        });
        toast.success(`${selectedFood.name} logged! 🎉`);
        onClose();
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
                const items = Array.isArray(data) ? data : (data.foodDictionary || []);
                if (items.length === 0) { toast.error('No items found in JSON'); return; }

                let updated = 0;
                let added = 0;

                for (const item of items) {
                    const existing = await db.foodDictionary.where('name').equals(item.name).first();
                    if (existing) {
                        await db.foodDictionary.update(existing.id, { ...item, id: existing.id });
                        updated++;
                    } else {
                        const { id, ...rest } = item;
                        await db.foodDictionary.add(rest);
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

    return (
        <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            <div onClick={e => e.stopPropagation()} style={{
                background: 'var(--bg-modal)', border: '1px solid var(--border)', borderRadius: '28px 28px 0 0',
                width: '100%', maxWidth: 480, height: '90vh', display: 'flex', flexDirection: 'column',
                boxShadow: '0 -8px 40px rgba(0,0,0,0.6)',
            }}>
                {/* Header */}
                <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                    <div style={{ width: 40, height: 4, background: 'var(--border-strong)', borderRadius: 99, position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)' }} />
                    <h3 style={{ fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>Add Food</h3>
                    <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: 99, background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                        <span className="material-symbols-outlined" style={{ fontSize: 16 }}>close</span>
                    </button>
                </div>

                {/* Meal Tabs */}
                <div style={{ display: 'flex', gap: 8, padding: '12px 16px 0', overflowX: 'auto', flexShrink: 0 }}>
                    {MEAL_TYPES.map(m => {
                        const mc = MEAL_COLOR[m];
                        return (
                            <button key={m} onClick={() => setMealType(m)} style={{
                                padding: '6px 14px', borderRadius: 99, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', fontFamily: 'var(--font-label)',
                                background: mealType === m ? mc.bg : 'var(--bg-input)',
                                color: mealType === m ? mc.text : 'var(--text-muted)',
                                border: `1px solid ${mealType === m ? mc.border : 'transparent'}`,
                                transition: 'all 0.15s ease',
                            }}>{m}</button>
                        );
                    })}
                </div>

                {/* Body */}
                <div style={{ flex: 1, overflowY: 'auto' }}>
                    {!selectedFood ? (
                        <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {/* Search & Import */}
                            <div style={{ display: 'flex', gap: 10 }}>
                                <div style={{ position: 'relative', flex: 1 }}>
                                    <span className="material-symbols-outlined" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: 18 }}>search</span>
                                    <input
                                        value={search} onChange={e => setSearch(e.target.value)}
                                        placeholder="Search food, brand, category…" autoFocus
                                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 16, padding: '12px 14px 12px 40px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }}
                                    />
                                </div>
                                <button onClick={handleImportJSON} style={{
                                    width: 44, height: 44, borderRadius: 16, background: 'var(--bg-input)', border: '1px solid var(--border)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)', flexShrink: 0
                                }}>
                                    <span className="material-symbols-outlined" style={{ fontSize: 20 }}>upload_file</span>
                                </button>
                            </div>

                            {/* Category Chips */}
                            <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
                                {['All', 'Combos', 'Veggie', 'Chicken', 'Protein', 'Indian'].map(c => (
                                    <button key={c} onClick={() => setCatFilter(c)} style={{
                                        padding: '5px 12px', borderRadius: 99, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap', fontFamily: 'var(--font-label)',
                                        background: catFilter === c ? 'rgba(126,217,158,0.15)' : 'var(--bg-input)',
                                        color: catFilter === c ? 'var(--accent)' : 'var(--text-muted)',
                                        border: catFilter === c ? '1px solid rgba(126,217,158,0.3)' : '1px solid var(--border)',
                                    }}>{c}</button>
                                ))}
                            </div>

                            {/* Veg Toggle */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span style={{ fontFamily: 'var(--font-label)', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>Vegetarian only</span>
                                <button onClick={() => setVegFilter(!vegFilter)} style={{
                                    width: 44, height: 24, borderRadius: 99, background: vegFilter ? 'var(--accent)' : 'var(--bg-input)', border: '1px solid var(--border)',
                                    position: 'relative', transition: 'background 0.2s ease',
                                }}>
                                    <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: vegFilter ? 22 : 2, transition: 'left 0.2s ease' }} />
                                </button>
                            </div>

                            {/* Food List */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {filtered.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '28px 0' }}>
                                        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12, fontFamily: 'var(--font-label)' }}>
                                            {search ? `No results for "${search}"` : 'No items found'}
                                        </p>
                                        {search && (
                                            <button onClick={() => setSelectedFood({ isNewCustom: true, name: search, calories: '', protein: '', carbs: '', fat: '', portionSize: 1, portionUnit: 'serving', emoji: '🍽️', imageUrl: '' })} style={{
                                                padding: '10px 20px', borderRadius: 14, background: 'rgba(126,217,158,0.1)', color: 'var(--accent)', fontWeight: 700, fontSize: 13, border: '1px solid rgba(126,217,158,0.25)', fontFamily: 'var(--font-label)',
                                            }}>
                                                + Create Custom Food
                                            </button>
                                        )}
                                    </div>
                                ) : filtered.slice(0, 60).map(food => (
                                    <div key={food.id} style={{ display: 'flex', gap: 6 }}>
                                        <button onClick={() => setSelectedFood(food)} style={{
                                            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
                                            background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 18,
                                            textAlign: 'left', transition: 'border-color 0.15s ease', flex: 1, minWidth: 0
                                        }}>
                                            <div style={{ width: 44, height: 44, borderRadius: 14, background: 'var(--bg-input)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0, overflow: 'hidden' }}>
                                                {food.imageUrl ? <img src={food.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="material-symbols-outlined" style={{ color: 'var(--text-muted)' }}>restaurant</span>}
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{food.name}</p>
                                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{food.portionSize} {food.portionUnit}{food.brand ? ` • ${food.brand}` : ''}</p>
                                            </div>
                                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 15, color: 'var(--accent)' }}>{food.calories}</p>
                                                <p style={{ fontFamily: 'var(--font-label)', fontSize: 9, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>kcal</p>
                                            </div>
                                        </button>
                                        <button onClick={() => setSelectedFood({ ...food, isEditing: true })} style={{
                                            width: 44, height: 44, borderRadius: 16, background: 'rgba(126,217,158,0.05)', border: '1px solid rgba(126,217,158,0.1)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', flexShrink: 0
                                        }}>
                                            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (selectedFood.isNewCustom || selectedFood.isEditing) ? (
                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <h4 style={{ fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
                                {selectedFood.isEditing ? 'Edit Dictionary Item' : 'Create Custom Food'}
                            </h4>
                            {[
                                { label: 'Food Name', key: 'name', type: 'text', placeholder: 'e.g. Appam & Stew' },
                                { label: 'Calories (kcal)', key: 'calories', type: 'number', placeholder: '150' },
                                { label: 'Portion Unit', key: 'portionUnit', type: 'text', placeholder: 'serving, cup, bowl' },
                                { label: 'Portion Size', key: 'portionSize', type: 'number', placeholder: '1' },
                            ].map(f => (
                                <div key={f.key}>
                                    <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>{f.label}</label>
                                    <input type={f.type} value={selectedFood[f.key]} placeholder={f.placeholder} onChange={e => setSelectedFood({ ...selectedFood, [f.key]: e.target.value })}
                                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }} />
                                </div>
                            ))}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                                {[{ label: 'Protein (g)', key: 'protein' }, { label: 'Carbs (g)', key: 'carbs' }, { label: 'Fat (g)', key: 'fat' }].map(f => (
                                    <div key={f.key}>
                                        <label style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>{f.label}</label>
                                        <input type="number" value={selectedFood[f.key]} onChange={e => setSelectedFood({ ...selectedFood, [f.key]: e.target.value })}
                                            style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none', textAlign: 'center' }} />
                                    </div>
                                ))}
                            </div>
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Image URL (optional)</label>
                                <input value={selectedFood.imageUrl} onChange={e => setSelectedFood({ ...selectedFood, imageUrl: e.target.value })} placeholder="https://..."
                                    style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--text-primary)', outline: 'none' }} />
                            </div>
                            <div style={{ display: 'flex', gap: 10, paddingBottom: 16 }}>
                                <button onClick={() => setSelectedFood(null)} style={{ flex: 1, padding: '14px', borderRadius: 16, background: 'var(--bg-input)', color: 'var(--text-secondary)', fontFamily: 'var(--font-headline)', fontWeight: 700 }}>Cancel</button>
                                <button onClick={async () => {
                                    if (!selectedFood.name || !selectedFood.calories) { toast.error('Name & Calories required'); return; }
                                    const updatedData = {
                                        name: selectedFood.name,
                                        brand: selectedFood.brand || 'Custom',
                                        category: selectedFood.category || 'Other',
                                        calories: Number(selectedFood.calories),
                                        protein: Number(selectedFood.protein || 0),
                                        carbs: Number(selectedFood.carbs || 0),
                                        fat: Number(selectedFood.fat || 0),
                                        portionSize: Number(selectedFood.portionSize || 1),
                                        portionUnit: selectedFood.portionUnit || 'serving',
                                        isVegetarian: selectedFood.isVegetarian !== undefined ? selectedFood.isVegetarian : true,
                                        isCombo: selectedFood.isCombo || false,
                                        emoji: selectedFood.emoji || '',
                                        imageUrl: selectedFood.imageUrl || null
                                    };

                                    if (selectedFood.isEditing) {
                                        await db.foodDictionary.update(selectedFood.id, updatedData);
                                        toast.success('Food updated!');
                                    } else {
                                        const id = await db.foodDictionary.add(updatedData);
                                        setSelectedFood({ id, ...updatedData });
                                        toast.success('Custom food saved!');
                                    }
                                    setSelectedFood(null);
                                }} style={{ flex: 2, padding: '14px', borderRadius: 16, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800 }}>
                                    {selectedFood.isEditing ? 'Update Dictionary' : 'Save to Dictionary'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                            {/* Selected food card */}
                            <div style={{ display: 'flex', gap: 14, padding: '16px', background: 'rgba(126,217,158,0.06)', borderRadius: 20, border: '1px solid rgba(126,217,158,0.2)' }}>
                                <div style={{ width: 60, height: 60, borderRadius: 16, background: 'var(--bg-input)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, overflow: 'hidden', flexShrink: 0 }}>
                                    {selectedFood.imageUrl ? <img src={selectedFood.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="material-symbols-outlined" style={{ color: 'var(--text-muted)' }}>restaurant</span>}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: 16, color: 'var(--text-primary)' }}>{selectedFood.name}</p>
                                    <p style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--accent)', fontWeight: 600, marginTop: 2 }}>
                                        {Math.round(selectedFood.calories * ((selectedFood.weights?.[selectedUnit] || (selectedUnit === 'gram' ? 1 : 100)) / 100))} kcal per {selectedUnit}
                                    </p>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                                        {[
                                            ['P', selectedFood.protein, '#60a5fa'],
                                            ['C', selectedFood.carbs, '#fbbf24'],
                                            ['F', selectedFood.fat, '#f87171'],
                                            ['Fib', selectedFood.fiber, '#a78bfa']
                                        ].map(([l, v, c]) => (
                                            <span key={l} style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, color: c }}>{l}: {v || 0}g</span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Unit Selection */}
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 10 }}>Select Unit</label>
                                <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                                    {availableUnits.map(unit => (
                                        <button key={unit} onClick={() => setSelectedUnit(unit)} style={{
                                            padding: '8px 16px', borderRadius: 12, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', fontFamily: 'var(--font-label)',
                                            background: selectedUnit === unit ? 'rgba(126,217,158,0.15)' : 'var(--bg-input)',
                                            color: selectedUnit === unit ? 'var(--accent)' : 'var(--text-muted)',
                                            border: selectedUnit === unit ? '1px solid rgba(126,217,158,0.3)' : '1px solid var(--border)',
                                        }}>{unit.charAt(0).toUpperCase() + unit.slice(1)}</button>
                                    ))}
                                </div>
                            </div>

                            {/* Quantity */}
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 10 }}>Quantity</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                                    <button onClick={() => setQuantity(q => Math.max(0.25, q - 0.25))} style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: 'var(--text-primary)', fontFamily: 'var(--font-headline)' }}>−</button>
                                    <span style={{ fontFamily: 'var(--font-headline)', fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', flex: 1, textAlign: 'center' }}>{quantity}</span>
                                    <button onClick={() => setQuantity(q => q + 0.25)} style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: 'var(--text-primary)', fontFamily: 'var(--font-headline)' }}>＋</button>
                                    <span style={{ fontFamily: 'var(--font-headline)', fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>
                                        {Math.round(selectedFood.calories * ((selectedFood.weights?.[selectedUnit] || (selectedUnit === 'gram' ? 1 : 100)) * quantity / 100))} kcal
                                    </span>
                                </div>
                            </div>

                            {/* Time & Notes */}
                            <div style={{ display: 'flex', gap: 10 }}>
                                <div style={{ flex: 1 }}>
                                    <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Time</label>
                                    <input type="time" value={time} onChange={e => setTime(e.target.value)}
                                        style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }} />
                                </div>
                            </div>
                            <div>
                                <label style={{ fontFamily: 'var(--font-label)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Notes (optional)</label>
                                <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Extra spicy"
                                    style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', fontFamily: 'var(--font-headline)', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }} />
                            </div>

                            <div style={{ display: 'flex', gap: 10, paddingBottom: 16 }}>
                                <button onClick={() => setSelectedFood(null)} style={{ flex: 1, padding: '14px', borderRadius: 16, background: 'var(--bg-input)', color: 'var(--text-secondary)', fontFamily: 'var(--font-headline)', fontWeight: 700 }}>Back</button>
                                <button onClick={logFood} style={{ flex: 2, padding: '14px', borderRadius: 16, background: 'var(--accent)', color: '#003921', fontFamily: 'var(--font-headline)', fontWeight: 800, boxShadow: '0 0 20px rgba(126,217,158,0.3)' }}>
                                    Log {mealType}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
