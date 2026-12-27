import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { BarChart3, FileSpreadsheet, Moon, ShieldCheck, Smartphone, Sun } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export function AuthGate({ isDark, onToggleTheme }: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setErrorMsg('Se cerró la ventana de acceso antes de completar el inicio de sesión.');
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setErrorMsg(
          `Este dominio (${host}) aún no está autorizado en Firebase. Agrégalo en Firebase Console → Authentication → Configuración → Dominios autorizados.`
        );
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setErrorMsg(
          'El navegador bloqueó la ventana emergente de Google. Permite las ventanas emergentes para este sitio e intenta de nuevo.'
        );
      } else {
        setErrorMsg(
          `Error al autenticar con Google${code ? ` (${code})` : ''}. Intenta de nuevo.`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between px-4 py-8 sm:px-6 lg:px-8">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display">
          Finanzas Personales
        </span>
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400">
            Registro General · COP · Excel
          </span>
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Control Financiero en Pesos Colombianos (COP)
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12]">
              Registra tus entradas y salidas desde el celular y expórtalas a Excel.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              Captura cada ingreso o gasto en segundos con formato de miles, consulta tus gráficos y
              filtros por categoría o fecha, y mantén un libro general guardado para siempre.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <Smartphone className="w-5 h-5 text-slate-900 dark:text-slate-100 mb-2.5" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
                Captura móvil rápida
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Formulario táctil optimizado para registrar gastos e ingresos al instante.
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <BarChart3 className="w-5 h-5 text-slate-900 dark:text-slate-100 mb-2.5" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
                Estadísticas y filtros
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Balance neto, gráficas por periodo y desglose porcentual por categoría.
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <FileSpreadsheet className="w-5 h-5 text-slate-900 dark:text-slate-100 mb-2.5" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
                Libro en Excel (.xlsx)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Descarga hojas organizadas con saldo acumulado o importa tus tablas previas.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Accede a tu libro general
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Inicia sesión con tu cuenta de Google para sincronizar tus registros entre tu
                celular y computadora de forma segura y permanente.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs text-red-700 dark:text-red-300"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full min-h-[48px] px-5 py-3 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-sm font-medium rounded-xl active:scale-[0.99] transition-all flex items-center justify-center gap-3 disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{loading ? 'Conectando...' : 'Continuar con Google'}</span>
            </button>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5" />
              <span>
                Tus datos se almacenan bajo tu cuenta privada con respaldo permanente y exportación
                completa a Excel en cualquier momento.
              </span>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-xs text-slate-400 dark:text-slate-500">
        Finanzas Personales · Sincronización en la nube y exportación Excel
      </footer>
      <OfflineIndicator />
    </div>
  );
}
