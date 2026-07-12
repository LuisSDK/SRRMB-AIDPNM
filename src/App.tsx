import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import type { Grupo, Screener } from './lib/supabase';
import LoginScreen from './components/LoginScreen';
import ScreeningForm from './components/ScreeningForm';
import ReportsScreen from './components/ReportsScreen';
import AdminPanel from './components/AdminPanel';

type Screen = 'login' | 'screening' | 'reports' | 'admin';

type Session = {
  grupo: Grupo;
  screener: Screener;
};

export default function App() {
  const [screen, setScreen] = useState<Screen>('login');
  const [session, setSession] = useState<Session | null>(null);
  const [showScreenerSelect, setShowScreenerSelect] = useState(false);

  const handleLogin = async (grupo: Grupo, screenerId: string) => {
    const { data } = await supabase
      .from('screeners')
      .select('*')
      .eq('id', screenerId)
      .maybeSingle();
    if (data) {
      setSession({ grupo, screener: data as Screener });
      setScreen('screening');
    }
  };

  const handleLogout = () => {
    setSession(null);
    setScreen('login');
  };

  if (screen === 'login' || !session) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  if (screen === 'reports') {
    return <ReportsScreen onBack={() => setScreen('screening')} />;
  }

  if (screen === 'admin') {
    return <AdminPanel onBack={() => setScreen('screening')} />;
  }

  if (showScreenerSelect) {
    return (
      <ScreenerSwitch
        grupo={session.grupo}
        onSelect={async (screenerId: string) => {
          const { data } = await supabase
            .from('screeners')
            .select('*')
            .eq('id', screenerId)
            .maybeSingle();
          if (data) {
            await supabase.from('trocas_turno').insert({
              grupo_id: session.grupo.id,
              screener_saiu_id: session.screener.id,
              screener_entrou_id: screenerId,
            });
            setSession({ ...session, screener: data as Screener });
            setShowScreenerSelect(false);
          }
        }}
        onCancel={() => setShowScreenerSelect(false)}
      />
    );
  }

  return (
    <ScreeningForm
      grupo={session.grupo}
      screener={session.screener}
      onTrocarScreener={() => setShowScreenerSelect(true)}
      onVerRelatorios={() => setScreen('reports')}
      onVerAdmin={() => setScreen('admin')}
      onLogout={handleLogout}
    />
  );
}

function ScreenerSwitch({
  grupo,
  onSelect,
  onCancel,
}: {
  grupo: Grupo;
  onSelect: (id: string) => void;
  onCancel: () => void;
}) {
  const [screeners, setScreeners] = useState<Screener[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('screeners')
      .select('*')
      .eq('grupo_id', grupo.id)
      .eq('ativo', true)
      .order('nome', { ascending: true })
      .then(({ data }) => {
        setScreeners(data || []);
        setLoading(false);
      });
  }, [grupo.id]);

  const GROUP_COLORS: Record<string, string> = {
    ALFA: 'bg-red-500', BRAVO: 'bg-blue-500', CHARLIE: 'bg-green-500', DELTA: 'bg-amber-500',
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6">
          <div className="flex items-center gap-3 mb-6">
            <span className={`w-5 h-5 rounded-full ${GROUP_COLORS[grupo.nome] || 'bg-slate-500'}`} />
            <h2 className="text-xl font-bold text-white">Trocar Screener</h2>
          </div>
          <p className="text-slate-400 text-sm mb-4">Selecione quem entra no posto:</p>

          {loading ? (
            <p className="text-slate-400 animate-pulse">A carregar...</p>
          ) : screeners.length === 0 ? (
            <p className="text-slate-500 text-sm">Nenhum screener ativo neste grupo.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {screeners.map((s) => (
                <button
                  key={s.id}
                  onClick={() => onSelect(s.id)}
                  className="w-full text-left px-4 py-3 rounded-xl bg-slate-700/50 border border-slate-600 text-slate-200 hover:bg-slate-700 hover:border-sky-500 transition-all duration-150 flex items-center gap-3"
                >
                  <span className="w-8 h-8 rounded-full bg-slate-600 flex items-center justify-center text-sm font-bold text-slate-300">
                    {s.nome.charAt(0).toUpperCase()}
                  </span>
                  {s.nome}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={onCancel}
            className="w-full mt-4 px-4 py-3 rounded-xl bg-slate-700 text-slate-200 font-medium hover:bg-slate-600 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
