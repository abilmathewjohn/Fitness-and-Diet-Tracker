import { useNavigate, useLocation } from 'react-router-dom';

const NAV_ITEMS = [
    { path: '/analytics', iconId: 'calendar_today', label: 'Daily' },
    { path: '/diet', iconId: 'restaurant', label: 'Diet' },
    { path: '/coach', iconId: 'auto_awesome', label: 'Coach' },
    { path: '/gym', iconId: 'fitness_center', label: 'Gym' },
    { path: '/profile', iconId: 'person', label: 'Profile' },
];

export default function BottomNav() {
    const navigate = useNavigate();
    const { pathname } = useLocation();

    return (
        <div className="floating-nav-container">
            <nav className="floating-nav-pill">
                {NAV_ITEMS.map(({ path, iconId, label }) => {
                    const active = pathname === path;
                    return (
                        <button
                            key={path}
                            onClick={() => navigate(path)}
                            className={`floating-nav-item${active ? ' active' : ''}`}
                        >
                            <div className="floating-nav-icon-wrap">
                                <span
                                    className="material-symbols-outlined"
                                    style={{
                                        fontVariationSettings: active ? "'FILL' 1, 'wght' 600" : "'FILL' 0, 'wght' 400",
                                        fontSize: 22,
                                        transition: 'all 0.25s cubic-bezier(0.34,1.2,0.64,1)',
                                    }}
                                >
                                    {iconId}
                                </span>
                            </div>
                            <span className="floating-nav-label">{label}</span>
                        </button>
                    );
                })}
            </nav>
        </div>
    );
}
