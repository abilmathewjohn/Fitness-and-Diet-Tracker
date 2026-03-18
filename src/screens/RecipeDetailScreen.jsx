import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

export default function RecipeDetailScreen() {
    const { id } = useParams();
    const navigate = useNavigate();

    const food = useLiveQuery(() => db.foodDictionary.get(Number(id)), [id]);

    if (!food) {
        return (
            <div className="main-container flex items-center justify-center">
                <p className="text-on-surface-variant font-label uppercase tracking-widest">Protocol Entry Not Found</p>
            </div>
        );
    }

    // Traditional Kerala ingredients based on food name (Simulated/Coded)
    const recipeData = {
        'Idli (Set of 3)': {
            ingredients: ['Parboiled Rice (2 cups)', 'Urad Dal (1/2 cup)', 'Fenugreek Seeds (1/2 tsp)', 'Salt', 'Water'],
            steps: [
                'Soak rice and dal separately for 6 hours.',
                'Grind to a smooth batter and ferment overnight (8-10 hours).',
                'Steam in idli molds for 10-12 minutes until fluffy.'
            ]
        },
        'Appam (Set of 2)': {
            ingredients: ['Raw Rice (2 cups)', 'Grated Coconut (1 cup)', 'Cooked Rice (1/2 cup)', 'Yeast/Toddal', 'Salt', 'Sugar'],
            steps: [
                'Grind soaked rice with coconut and cooked rice.',
                'Add yeast and ferment until doubled in volume.',
                'Swirl batter in an Appachatti to get lacy edges and soft center.'
            ]
        },
        'Puttu & Kadala Curry': {
            ingredients: ['Rice Flour (Puttu Podi)', 'Grated Coconut', 'Black Chickpeas (Kadala)', 'Kerala Spices', 'Coconut Milk'],
            steps: [
                'Moisten rice flour with salt water to a crumbly texture.',
                'Steam in a Puttu Kutti with layers of coconut.',
                'Serve with spicy Kadala curry tempered with coconut oil.'
            ]
        }
    };

    const details = recipeData[food.name] || {
        ingredients: ['Scanning local registry for ingredients...', 'Traditional Kerala spices', 'Farm-fresh local produce'],
        steps: ['Follow traditional Kerala slow-cooking methods.', 'Tempering with coconut oil and curry leaves is mandatory.']
    };

    return (
        <div className="main-container text-on-surface font-body shadow-2xl shadow-primary/5">
            {/* Immersive Header */}
            <div className="relative h-80 overflow-hidden">
                <img src={food.imageUrl} alt={food.name} className="w-full h-full object-cover scale-110 blur-[2px] opacity-60" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/40 to-transparent"></div>

                <header className="absolute top-0 left-0 right-0 z-50 px-6 py-4 flex items-center justify-between">
                    <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-xl flex items-center justify-center bg-black/20 backdrop-blur-xl border border-white/5 text-white transition-all active:scale-90">
                        <span className="material-symbols-outlined">arrow_back</span>
                    </button>
                    <div className="flex gap-2">
                        <div className="px-3 py-1 bg-primary/20 backdrop-blur-md rounded-lg border border-primary/30 text-primary text-[10px] font-black uppercase tracking-widest">
                            {food.category}
                        </div>
                    </div>
                </header>

                <div className="absolute bottom-8 left-6 right-6">
                    <h1 className="font-headline text-4xl font-black tracking-tight text-white uppercase break-words leading-none mb-2">
                        {food.name}
                    </h1>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>timer</span>
                            <span className="font-label text-[10px] text-white/60 uppercase tracking-widest font-bold">45 Mins Prep</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-secondary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>restaurant</span>
                            <span className="font-label text-[10px] text-white/60 uppercase tracking-widest font-bold">{food.portionSize} {food.portionUnit}</span>
                        </div>
                    </div>
                </div>
            </div>

            <main className="px-6 -mt-4 relative z-10 space-y-8 pb-32">
                {/* Macro Console */}
                <div className="glass-card p-6 border-white/10 bg-surface/40 flex justify-between items-center shadow-2xl">
                    <div className="flex flex-col gap-1">
                        <span className="font-headline text-3xl font-black text-primary">{food.calories}</span>
                        <span className="font-label text-[10px] text-on-surface-variant uppercase tracking-[0.2em] font-bold">Kilo-Calories</span>
                    </div>
                    <div className="h-10 w-[1px] bg-white/5"></div>
                    <div className="flex gap-6">
                        <div className="flex flex-col">
                            <span className="font-headline font-bold text-lg">{food.protein}g</span>
                            <span className="font-label text-[8px] text-on-surface-variant uppercase tracking-widest">Protein</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="font-headline font-bold text-lg text-secondary">{food.carbs}g</span>
                            <span className="font-label text-[8px] text-on-surface-variant uppercase tracking-widest">Carbs</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="font-headline font-bold text-lg text-tertiary">{food.fat}g</span>
                            <span className="font-label text-[8px] text-on-surface-variant uppercase tracking-widest">Fat</span>
                        </div>
                    </div>
                </div>

                {/* Synthesis Section: Ingredients */}
                <section className="space-y-4">
                    <div className="flex items-center gap-3">
                        <h3 className="font-headline text-xl font-black uppercase tracking-tight">Requirement List</h3>
                        <div className="flex-1 h-[1px] bg-white/5"></div>
                    </div>
                    <ul className="grid grid-cols-1 gap-3">
                        {details.ingredients.map((ing, i) => (
                            <li key={i} className="flex items-center gap-4 bg-white/[0.02] border border-white/5 p-4 rounded-2xl group hover:bg-white/[0.04] transition-all cursor-default">
                                <div className="w-2 h-2 rounded-full bg-primary/40 group-hover:bg-primary group-hover:scale-125 transition-all"></div>
                                <span className="font-body text-sm font-medium text-on-surface/80">{ing}</span>
                            </li>
                        ))}
                    </ul>
                </section>

                {/* Protocol Section: Steps */}
                <section className="space-y-4">
                    <div className="flex items-center gap-3">
                        <h3 className="font-headline text-xl font-black uppercase tracking-tight">Execution Protocol</h3>
                        <div className="flex-1 h-[1px] bg-white/5"></div>
                    </div>
                    <div className="space-y-6">
                        {details.steps.map((step, i) => (
                            <div key={i} className="flex gap-5 relative group">
                                <div className="flex flex-col items-center shrink-0">
                                    <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-label text-xs font-black text-primary group-hover:bg-primary group-hover:text-[#000] transition-all">
                                        {i + 1}
                                    </div>
                                    {i !== details.steps.length - 1 && <div className="w-[1px] flex-1 bg-white/5 my-2"></div>}
                                </div>
                                <div className="pb-4">
                                    <p className="font-body text-sm leading-relaxed text-on-surface-variant group-hover:text-on-surface transition-colors">
                                        {step}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* AI Insight */}
                <div className="bg-secondary/5 border border-secondary/20 p-6 rounded-3xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-125 transition-all">
                        <span className="material-symbols-outlined text-4xl text-secondary">flare</span>
                    </div>
                    <h5 className="font-headline font-black text-xs text-secondary uppercase tracking-[0.2em] mb-2">Nutritional Synthesis</h5>
                    <p className="text-on-surface-variant font-body text-xs italic leading-relaxed">
                        This meal provides a balanced release of energy. The fermented nature of Kerala breakfast items like {food.name} enhances gut bio-availability and improves magnesium absorption.
                    </p>
                </div>
            </main>
        </div>
    );
}
