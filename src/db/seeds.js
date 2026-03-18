import { db } from './db';
import foodData from './foodData.json';

/**
 * Seed the food and exercise dictionaries on first launch.
 */
export async function seedDatabase() {
    const count = await db.foodDictionary.count();
    // If we already have a significant amount of data, don't re-seed
    if (count > 3000) return;

    await db.foodDictionary.clear();
    await db.exerciseDictionary.clear();

    // ─── FOOD DICTIONARY ──────────────────────────────────────────
    // Map the external data format to our DB schema
    const mappedFoods = foodData.map(f => ({
        name: f.name,
        calories: f.cal,
        protein: f.pro,
        carbs: f.carb,
        fat: f.fat,
        fiber: f.fib || 0,
        imageUrl: f.imageUrl || null,
        weights: f.weights || { gram: 1, serving: 100 },
        mealType: 'Any',
        isVegetarian: true,
        category: 'General',
        portionSize: 100, // Default to 100g for base nutrients
        portionUnit: 'g',
    }));

    await db.foodDictionary.bulkAdd(mappedFoods);

    // ─── EXERCISE DICTIONARY ──────────────────────────────────────
    await db.exerciseDictionary.bulkAdd([
        // Cardio
        { name: 'Treadmill Walk', category: 'Cardio', trackingType: 'cardio', met: 3.5, iconId: 'directions_walk' },
        { name: 'Treadmill Run', category: 'Cardio', trackingType: 'cardio', met: 8, iconId: 'directions_run' },
        { name: 'Outdoor Running', category: 'Cardio', trackingType: 'cardio', met: 9.8, iconId: 'run_circle' },
        { name: 'Cycling', category: 'Cardio', trackingType: 'cardio', met: 7.5, iconId: 'directions_bike' },
        { name: 'Swimming', category: 'Cardio', trackingType: 'cardio', met: 6, iconId: 'pool' },
        { name: 'Jump Rope', category: 'Cardio', trackingType: 'cardio', met: 11, iconId: 'jump_rope' },
        { name: 'Rowing Machine', category: 'Cardio', trackingType: 'cardio', met: 7, iconId: 'rowing' },
        { name: 'Elliptical', category: 'Cardio', trackingType: 'cardio', met: 5, iconId: 'featured_play_list' }, 
        { name: 'Stair Climber', category: 'Cardio', trackingType: 'cardio', met: 9, iconId: 'stairs' },

        // Strength
        { name: 'Barbell Squats', category: 'Strength', trackingType: 'weighted', met: 8.0, iconId: 'fitness_center' },
        { name: 'Barbell Deadlift', category: 'Strength', trackingType: 'weighted', met: 9.0, iconId: 'exercise' },
        { name: 'Bench Press', category: 'Strength', trackingType: 'weighted', met: 6.0, iconId: 'fitness_center' },
        { name: 'Dumbbell Bicep Curls', category: 'Strength', trackingType: 'weighted', met: 3.0, iconId: 'fitness_center' },
        { name: 'Shoulder Press', category: 'Strength', trackingType: 'weighted', met: 6.0, iconId: 'fitness_center' },
        { name: 'Lat Pulldown', category: 'Strength', trackingType: 'weighted', met: 4.5, iconId: 'fitness_center' },
        { name: 'Cable Fly', category: 'Strength', trackingType: 'weighted', met: 4.0, iconId: 'fitness_center' },
        { name: 'Leg Press', category: 'Strength', trackingType: 'weighted', met: 5.0, iconId: 'fitness_center' },
        { name: 'Barbell Row', category: 'Strength', trackingType: 'weighted', met: 6.0, iconId: 'fitness_center' },
        { name: 'Tricep Pushdown', category: 'Strength', trackingType: 'weighted', met: 3.0, iconId: 'fitness_center' },
        { name: 'Dumbbell Lunges', category: 'Strength', trackingType: 'weighted', met: 5.0, iconId: 'fitness_center' },
        { name: 'Hack Squat', category: 'Strength', trackingType: 'weighted', met: 6.0, iconId: 'fitness_center' },
        { name: 'Romanian Deadlift', category: 'Strength', trackingType: 'weighted', met: 7.0, iconId: 'fitness_center' },
        { name: 'Incline Dumbbell Press', category: 'Strength', trackingType: 'weighted', met: 6.0, iconId: 'fitness_center' },
        { name: 'Face Pulls', category: 'Strength', trackingType: 'weighted', met: 3.0, iconId: 'fitness_center' },
        { name: 'Lateral Raise', category: 'Strength', trackingType: 'weighted', met: 3.0, iconId: 'fitness_center' },
        { name: 'Calf Raise', category: 'Strength', trackingType: 'weighted', met: 3.0, iconId: 'fitness_center' },

        // Bodyweight
        { name: 'Push-ups', category: 'Bodyweight', trackingType: 'reps', met: 4.0, iconId: 'line_weight' },
        { name: 'Pull-ups', category: 'Bodyweight', trackingType: 'reps', met: 8.0, iconId: 'vertical_align_top' },
        { name: 'Dips', category: 'Bodyweight', trackingType: 'reps', met: 3.5, iconId: 'fitness_center' },
        { name: 'Plank', category: 'Bodyweight', trackingType: 'duration', met: 2.8, iconId: 'horizontal_rule' },
        { name: 'Burpees', category: 'Bodyweight', trackingType: 'reps', met: 11.0, iconId: 'electric_bolt' },
        { name: 'Mountain Climbers', category: 'Bodyweight', trackingType: 'duration', met: 8.0, iconId: 'terrain' },
        { name: 'Sit-ups / Crunches', category: 'Bodyweight', trackingType: 'reps', met: 3.0, iconId: 'fitness_center' },
        { name: 'Bodyweight Squats', category: 'Bodyweight', trackingType: 'reps', met: 5.0, iconId: 'accessibility_new' },

        // Yoga / Flexibility
        { name: 'Yoga', category: 'Flexibility', trackingType: 'duration', met: 3.0, iconId: 'self_improvement' },
        { name: 'Sun Salutation (Surya Namaskar)', category: 'Flexibility', trackingType: 'reps', met: 4.0, iconId: 'light_mode' },
        { name: 'Stretching', category: 'Flexibility', trackingType: 'duration', met: 2.3, iconId: 'fitness_center' },
    ]);
}
