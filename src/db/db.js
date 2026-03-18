import Dexie from 'dexie';

/**
 * FitTrack DB — Local-first IndexedDB via Dexie.js
 * v7: Added healthMetrics and workoutPlans
 */
export const db = new Dexie('FitTrackDB');

db.version(7).stores({
    users: '++id, name, gender',
    weightLogs: '++id, userId, loggedAt',
    foodDictionary: '++id, name, mealType, isVegetarian, brand, category, isCombo',
    exerciseDictionary: '++id, name, category, trackingType',
    dietLogs: '++id, userId, foodId, loggedAt, mealType, isVegetarian',
    gymLogs: '++id, userId, exerciseId, loggedAt, category',
    waterLogs: '++id, userId, loggedAt, amountMl',
    coachMessages: '++id, role, createdAt',
    healthMetrics: '++id, userId, loggedAt, type', // type: 'sleep', 'heartRate', 'recovery'
    workoutPlans: '++id, userId, day, title, time', // planned workouts
}).upgrade(async tx => {
    // Upgrades are handled by Dexie automatically based on stores definition
    // but we can add manual transformations if needed.
});


export default db;
