import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAppStore } from '../context/AppContext';
import { LayoutDashboard, Users, GraduationCap, UtensilsCrossed, Receipt, Shield, LogOut, Menu, Coffee, ShoppingCart, FileText, CreditCard } from 'lucide-react';

const Layout = ({ children }) => {
    const { state, logout, saveStatus } = useAppStore();
    const location = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    // Consolidated Menu Items with Role Based Access
    const menuItems = [
        { icon: LayoutDashboard, label: 'Inicio', path: '/' },
        { icon: ShoppingCart, label: 'Punto de Venta', path: '/pos', roles: ['admin', 'staff'] },
        { icon: GraduationCap, label: 'Alumnos', path: '/students', roles: ['admin', 'staff'] },
        { icon: UtensilsCrossed, label: 'Menú', path: '/inventory', roles: ['admin', 'staff'] },
        { icon: FileText, label: 'Reportes', path: '/reports', roles: ['admin', 'staff'] },
        { icon: CreditCard, label: 'Cuotas', path: '/fees', roles: ['admin'] },
        { icon: Users, label: 'Usuarios', path: '/users', roles: ['admin'] },
    ];

    // Special menu for parents
    const parentMenu = [
        { path: '/parent-portal', label: 'Mi Familia', icon: Users }
    ];

    const activeMenu = state.currentUser?.role === 'parent' ? parentMenu : menuItems;

    const filteredMenu = activeMenu.filter(item => {
        if (!state.currentUser) return false;
        if (!item.roles) return true;
        return item.roles.includes(state.currentUser.role);
    });

    return (
        <div className="flex flex-col min-h-screen bg-gray-50">
            {/* Top Navigation Bar - BLUE THEME */}
            <header className="bg-blue-900 shadow-md border-b border-blue-800 sticky top-0 z-50 text-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between h-16">
                        {/* Logo & Brand */}
                        <div className="flex items-center gap-3">
                            {/* White background circle for logo transparency if needed, or just raw if it looks good */}
                            <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center pt-1 md:bg-transparent md:pt-0">
                                <img src="/fire_logo.svg" alt="Logo" className="w-6 h-6 md:w-8 md:h-8 object-contain" />
                            </div>
                            <span className="font-bold text-xl text-white hidden md:block">Sistema Escolar</span>
                        </div>

                        {/* Desktop Menu */}
                        <div className="hidden md:flex items-center space-x-1">
                            {filteredMenu.map((item) => {
                                const Icon = item.icon;
                                const isActive = location.pathname === item.path;
                                return (
                                    <Link
                                        key={item.path}
                                        to={item.path}
                                        className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive
                                                ? 'bg-blue-800 text-white border-b-4 border-orange-500 shadow-inner'
                                                : 'text-blue-200 hover:bg-blue-800 hover:text-white'
                                            }`}
                                    >
                                        <Icon size={18} className="mr-2" />
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </div>

                        {/* Right Side: Sync Status & User Profile */}
                        <div className="flex items-center gap-4">
                            {/* Sync Status Indicator - Adapted for Dark Background */}
                            <div
                                className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer select-none transition-colors border ${saveStatus === 'saved' ? 'bg-green-900 border-green-700 text-green-300' :
                                        saveStatus === 'error' ? 'bg-red-900 border-red-700 text-red-300' :
                                            'bg-orange-900 border-orange-700 text-orange-300'
                                    }`}
                                onClick={() => window.location.reload()}
                                title="Clic para recargar"
                            >
                                {saveStatus === 'saving' && <span>⟳...</span>}
                                {saveStatus === 'saved' && <span>✓ OK</span>}
                                {saveStatus === 'error' && <span>⚠ Error</span>}
                            </div>

                            <div className="flex items-center gap-3 pl-4 border-l border-blue-700">
                                <div className="text-right hidden sm:block">
                                    <p className="text-sm font-medium text-white leading-none">{state.currentUser?.name}</p>
                                    <p className="text-xs text-blue-300 mt-1 capitalize">{state.currentUser?.role === 'admin' ? 'Administrador' : 'Personal'}</p>
                                </div>
                                <button
                                    onClick={logout}
                                    className="p-2 rounded-full text-blue-300 hover:bg-blue-800 hover:text-white transition-colors"
                                    title="Cerrar Sesión"
                                >
                                    <LogOut size={20} />
                                </button>

                                {/* Mobile Menu Button */}
                                <div className="md:hidden flex items-center">
                                    <button
                                        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                                        className="p-2 rounded-md text-blue-200 hover:text-white hover:bg-blue-800 focus:outline-none"
                                    >
                                        <Menu size={24} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Mobile Menu Dropdown - Keep White for readability */}
                {isMobileMenuOpen && (
                    <div className="md:hidden bg-white border-t border-gray-200 text-gray-900 shadow-xl">
                        <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
                            {filteredMenu.map((item) => {
                                const Icon = item.icon;
                                const isActive = location.pathname === item.path;
                                return (
                                    <Link
                                        key={item.path}
                                        to={item.path}
                                        onClick={() => setIsMobileMenuOpen(false)}
                                        className={`flex items-center px-3 py-2 rounded-md text-base font-medium ${isActive
                                                ? 'bg-orange-50 text-orange-600 border-l-4 border-orange-500'
                                                : 'text-gray-600 hover:bg-blue-50 hover:text-blue-700'
                                            }`}
                                    >
                                        <Icon size={20} className="mr-3" />
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}
            </header>

            {/* Main Content Area */}
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {children}
            </main>
        </div>
    );
};

export default Layout;
