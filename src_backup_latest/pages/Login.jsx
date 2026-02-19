import React, { useState } from 'react';
import { useAppStore } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Card } from '../components/ui';
import { LogIn } from 'lucide-react';

const Login = () => {
    const { state, login, loadData } = useAppStore();
    const navigate = useNavigate();

    // Form State
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    // Debug/Reset State
    const [isResetting, setIsResetting] = useState(false);

    const handleLogin = (e) => {
        e.preventDefault();
        setError('');

        const success = login(username, password);
        if (success) {
            // Redirect based on role
            const user = state.systemUsers.find(u => u.username === username);
            if (user?.role === 'parent') {
                navigate('/parent-portal');
            } else {
                navigate('/');
            }
        } else {
            setError('Credenciales incorrectas');
        }
    };



    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
            <div className="max-w-md w-full">
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <img
                            src="/fire_logo.svg"
                            alt="Logo Escolar"
                            className="h-20 w-20"
                            onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }}
                        />
                        <div className="hidden h-20 w-20 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-2xl">
                            FA
                        </div>
                    </div>
                    <h2 className="text-3xl font-extrabold text-gray-900">Iniciar Sesión</h2>
                    <p className="mt-2 text-sm text-gray-600">
                        Sistema de Control Escolar v2.4
                    </p>
                </div>

                <Card className="bg-white shadow-xl p-8">
                    <form onSubmit={handleLogin} className="space-y-6">
                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded text-sm text-center">
                                {error}
                            </div>
                        )}

                        <div>
                            <Input
                                label="Usuario"
                                type="text"
                                placeholder="Ingresa tu usuario"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                required
                                className="w-full"
                            />
                        </div>

                        <div>
                            <Input
                                label="Contraseña"
                                type="password"
                                placeholder="Ingresa tu contraseña"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                className="w-full"
                            />
                        </div>

                        <Button type="submit" className="w-full flex justify-center py-3 text-lg">
                            <LogIn size={20} className="mr-2" />
                            Ingresar
                        </Button>
                    </form>

                    {/* Status */}
                    <div className="mt-6 border-t pt-4 text-center">
                        <p className="text-xs text-gray-400 mb-2">
                            {state.systemUsers?.length > 0 ?
                                <span className="text-green-600 flex items-center justify-center gap-1">● Sistema Online</span>
                                : <span className="text-orange-500">● Conectando al servidor...</span>}
                        </p>
                    </div>

                </Card>
                <p className="text-center mt-6 text-xs text-gray-400">
                    Sistema de Control Escolar v2.0
                </p>
            </div>
        </div>
    );
};

export default Login;
