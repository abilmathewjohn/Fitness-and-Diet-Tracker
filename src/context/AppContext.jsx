import { createContext, useContext, useState } from 'react';

const AppContext = createContext(null);

export function AppProvider({ children }) {
    const [isVeg, setIsVeg] = useState(false); // false = show all, true = veg only
    const [selectedDate, setSelectedDate] = useState(new Date());

    return (
        <AppContext.Provider value={{ isVeg, setIsVeg, selectedDate, setSelectedDate }}>
            {children}
        </AppContext.Provider>
    );
}

export const useApp = () => useContext(AppContext);
