import React, { useState } from 'react';
import { useAppStore } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Card } from '../components/ui';
import { LogIn } from 'lucide-react';

const Login = () => {
    const { state, login, hardReset, restoreData, addSystemUser } = useAppStore();
    const navigate = useNavigate();
    const fileInputRef = React.useRef(null);
    const [confirmAction, setConfirmAction] = useState(null); // 'reset' | 'restore' | 'bootstrap' | 'cloud'
    const [confirmPassword, setConfirmPassword] = useState('');

    const handleHardReset = () => {
        if (confirmAction !== 'reset') {
            setConfirmAction('reset');
            return;
        }

        if (state.systemUsers?.length > 0) {
            const isAdminPassword = state.systemUsers.some(u => u.role === 'admin' && u.password === confirmPassword);
            if (!isAdminPassword) {
                alert("Contraseña de Administrador incorrecta.");
                setConfirmPassword('');
                setConfirmAction(null);
                return;
            }
        }
        
        hardReset();
        setConfirmAction(null);
        setConfirmPassword('');
    };

    const handleRestoreBackup = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            if (confirmAction !== 'restore') {
                setConfirmAction('restore');
                alert("⚠️ Confirma volviendo a seleccionar el archivo para sobre-escribir el sistema.");
                setTimeout(() => setConfirmAction(null), 10000);
                return;
            }
            
            try {
                const json = JSON.parse(event.target.result);
                setIsResetting(true);
                await restoreData(json);
                alert("Respaldo restaurado con éxito. El sistema se reiniciará.");
                window.location.reload();
            } catch (err) {
                alert("Error al leer el archivo: " + err.message);
            } finally {
                setIsResetting(false);
                setConfirmAction(null);
            }
        };
        reader.readAsText(file);
    };

    const bootstrapAdmin = async () => {
        if (confirmAction !== 'bootstrap') {
            setConfirmAction('bootstrap');
            setTimeout(() => setConfirmAction(null), 3000);
            return;
        }
        
        const adminUser = {
            id: 'admin-initial',
            name: 'Administrador Inicial',
            username: 'admin',
            password: 'admin',
            role: 'admin'
        };
        setIsResetting(true);
        await addSystemUser(adminUser);
        alert("Usuario 'admin' con contraseña 'admin' creado. Intenta ingresar ahora.");
        setIsResetting(false);
        setConfirmAction(null);
    };

    const handleLocalToCloud = async () => {
        if (confirmAction !== 'cloud') {
            setConfirmAction('cloud');
            setTimeout(() => setConfirmAction(null), 3000);
            return;
        }

        setIsResetting(true);
        const success = await restoreData(state);
        if (success) {
            alert("¡Datos subidos con éxito! Ahora puedes ingresar.");
        }
        setIsResetting(false);
        setConfirmAction(null);
    };

    const handleDownloadBackup = () => {
        const dataStr = JSON.stringify(state, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
        const exportFileDefaultName = `respaldo_faeats_${new Date().toISOString().split('T')[0]}.json`;

        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    };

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

                    {/* Status & Diagnostics */}
                    <div className="mt-6 border-t pt-4">
                        <div className="flex justify-between items-center mb-2">
                            <p className="text-xs font-mono">
                                {state.systemUsers?.length > 0 ?
                                    <span className="text-green-600 flex items-center gap-1 font-bold">● SISTEMA ONLINE</span>
                                    : <span className="text-orange-500 animate-pulse font-bold">● CONECTANDO...</span>}
                            </p>
                            <span className="text-[10px] text-gray-400 font-mono">v{state.version}</span>
                        </div>

                        {state._logs?.length > 0 && (
                            <div className="bg-black/5 rounded p-2 max-h-32 overflow-y-auto mt-2">
                                <p className="text-[9px] uppercase text-gray-400 font-bold mb-1 border-b pb-1">Logs del Servidor:</p>
                                {state._logs.map((log, i) => (
                                    <div key={i} className="text-[9px] font-mono text-gray-600 border-b border-black/5 last:border-0 py-0.5">
                                        {log}
                                    </div>
                                ))}
                            </div>
                        )}

                        {state.lastError && (
                            <div className="mt-2 p-2 bg-red-100 border border-red-200 rounded text-[10px] text-red-700 font-mono break-all">
                                <strong>ERROR:</strong> {state.lastError}
                            </div>
                        )}

                        {!state.systemUsers?.length && (
                            <div className="mt-4 space-y-3">
                                <p className="text-[10px] text-gray-400 italic text-center">
                                    Si esto tarda más de 10 segundos, verifica tu conexión o los permisos de Firebase.
                                </p>

                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={bootstrapAdmin}
                                        disabled={isResetting}
                                        className={`text-[10px] font-bold uppercase border rounded py-2 transition-all disabled:opacity-50 ${confirmAction === 'bootstrap' ? 'bg-blue-600 text-white border-blue-600' : 'text-blue-600 border-blue-200 hover:bg-blue-50'}`}
                                    >
                                        {confirmAction === 'bootstrap' ? '¿Crear Admin?' : '🚀 Bootstrap Admin'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isResetting}
                                        className="text-[10px] text-purple-600 hover:text-purple-700 font-bold uppercase border border-purple-200 rounded py-2 transition-all hover:bg-purple-50 disabled:opacity-50"
                                    >
                                        📥 Subir Respaldo
                                    </button>
                                </div>

                                {confirmAction === 'reset' && state.systemUsers?.length > 0 && (
                                    <input
                                        type="password"
                                        placeholder="Contraseña Administrador"
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        className="w-full text-center text-[10px] p-2 mb-2 border border-red-300 rounded outline-none focus:border-red-500 text-gray-900"
                                    />
                                )}
                                <button
                                    type="button"
                                    onClick={handleHardReset}
                                    disabled={isResetting}
                                    className={`w-full text-[10px] font-bold uppercase border rounded py-2 transition-all disabled:opacity-50 ${confirmAction === 'reset' ? 'text-white bg-red-600 border-red-600' : 'text-red-500 border-red-200 hover:bg-red-50 hover:text-red-700'}`}
                                >
                                    {confirmAction === 'reset' ? '⚠ CONFIRMAR LIMPIEZA TOTAL' : '⚠ Forzar Limpieza y Reiniciar'}
                                </button>
                                {confirmAction === 'reset' && (
                                    <button onClick={() => { setConfirmAction(null); setConfirmPassword(''); }} className="w-full mt-2 text-[9px] text-gray-400 hover:text-gray-600">
                                        Cancelar
                                    </button>
                                )}

                                {/* New Recovery Section */}
                                {state.users?.length > 0 && !state.systemUsers?.length && (
                                    <div className="mt-6 border-t border-blue-100 pt-4 bg-blue-50/50 p-4 rounded-lg border-dashed">
                                        <p className="text-[10px] text-blue-800 font-bold uppercase mb-2 text-center">
                                            ¡Detección de Datos Locales!
                                        </p>
                                        <p className="text-[9px] text-blue-600 mb-4 text-center">
                                            Este dispositivo tiene {state.users.length} alumnos guardados.
                                            Puedes subirlos a la nube ahora.
                                        </p>
                                        <div className="flex flex-col gap-2">
                                            <button
                                                type="button"
                                                onClick={handleLocalToCloud}
                                                disabled={isResetting}
                                                className={`w-full text-[10px] font-bold py-2 rounded shadow-sm transition-all uppercase ${confirmAction === 'cloud' ? 'bg-orange-600 text-white' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                                            >
                                                {confirmAction === 'cloud' ? '¿Confirmar Subida?' : '☁️ Subir datos de este equipo a la Nube'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleDownloadBackup}
                                                className="w-full text-blue-600 text-[9px] font-bold py-1 border border-blue-200 rounded hover:bg-white transition-all"
                                            >
                                                💾 Descargar una copia (Respaldo JSON)
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleRestoreBackup}
                                    accept=".json"
                                    className="hidden"
                                />
                            </div>
                        )}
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
