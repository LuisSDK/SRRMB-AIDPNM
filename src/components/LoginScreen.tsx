import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getGrupoOnDuty, getCurrentTurno, getSemanaAtual } from '../lib/schedule';
import type { Grupo } from '../lib/supabase';
import { Luggage } from "lucide-react";

type Props = {
  onLogin: (grupo: Grupo, screenerId: string) => void;
};

const GROUP_STYLES: Record<string, { bg: string; border: string; ring: string }> = {
  ALFA: { bg: 'bg-red-500', border: 'border-red-500', ring: 'ring-red-400' },
  BRAVO: { bg: 'bg-blue-500', border: 'border-blue-500', ring: 'ring-blue-400' },
  CHARLIE: { bg: 'bg-green-500', border: 'border-green-500', ring: 'ring-green-400' },
  DELTA: { bg: 'bg-amber-500', border: 'border-amber-500', ring: 'ring-amber-400' },
};

const TURNO_LABELS: Record<string, string> = {
  '08-14': '08h - 14h',
  '14-19': '14h - 19h',
  '19-02': '19h - 02h',
  '02-08': '02h - 08h',
  FOLGA: 'Folga',
};

export default function LoginScreen({ onLogin }: Props) {
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [suggestedGrupo, setSuggestedGrupo] = useState<string | null>(null);
  const [selectedGrupo, setSelectedGrupo] = useState<Grupo | null>(null);
  const [screeners, setScreeners] = useState<{ id: string; nome: string }[]>([]);
  const [selectedScreener, setSelectedScreener] = useState('');
  const [loading, setLoading] = useState(true);
  const [turno, setTurno] = useState('');
  const [semana, setSemana] = useState(1);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
      const timer = setInterval(() => setNow(new Date()), 1000);
      return () => clearInterval(timer);
    }, []);

  useEffect(() => {
    async function init() {
      const now = new Date();
      setTurno(getCurrentTurno(now));
      setSemana(await getSemanaAtual());

      const { data: gruposData } = await supabase
        .from('grupos')
        .select('*')
        .order('nome', { ascending: true });
      setGrupos(gruposData || []);

      const suggested = await getGrupoOnDuty(now);
      if (suggested) setSuggestedGrupo(suggested.nome);

      setLoading(false);
    }
    init();
  }, []);

  useEffect(() => {
    async function loadScreeners() {
      if (!selectedGrupo) {
        setScreeners([]);
        return;
      }
      const { data } = await supabase
        .from('screeners')
        .select('id, nome')
        .eq('grupo_id', selectedGrupo.id)
        .eq('ativo', true)
        .order('nome', { ascending: true });
      setScreeners(data || []);
    }
    loadScreeners();
  }, [selectedGrupo]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-slate-400 animate-pulse text-lg">A carregar sistema...</div>
      </div>
    );
  }

  if (!selectedGrupo) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl">
          <div className="text-center mb-4">
            <h1 className="text-2xl font-bold text-white tracking-tight">Sistema de Registo de Revistas Manuais de Bagagens</h1>
            <p className="text-slate-400 mt-1">Aeroporto Internacional da Praia — Nelson Mandela</p>
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 mt-2 shadow-lg shadow-blue-900/50">
              <Luggage className="w-8 h-8 text-white" strokeWidth={1.5} />
            </div>
          </div>

          <div className="bg-slate-800 rounded-2xl shadow-xl border border-slate-700 p-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-slate-400 text-sm">Data / Hora atual</p>
                <p className="text-white font-semibold">{now.toLocaleString('pt-PT')}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-400 text-sm">Turno / Ciclo</p>
                <p className="text-white font-semibold">{TURNO_LABELS[turno] || turno} / Semana {semana}</p>
              </div>
            </div>

            {suggestedGrupo && (
              <div className="mb-4 bg-sky-500/10 border border-sky-500/30 rounded-xl p-3 flex items-center gap-2">
                <span className="text-sky-400 text-lg">→</span>
                <p className="text-sky-300 text-sm">
                  Grupo atual: <span className="font-bold">{suggestedGrupo}</span>
                </p>
              </div>
            )}

            <p className="text-slate-300 font-medium mb-3">Selecione o grupo em serviço:</p>
            <div className="grid grid-cols-2 gap-3">
              {grupos.map((g) => {
                const style = GROUP_STYLES[g.nome] || GROUP_STYLES.ALFA;
                const isSuggested = g.nome === suggestedGrupo;
                return (
                  <button
                    key={g.id}
                    onClick={() => setSelectedGrupo(g)}
                    className={`relative flex items-center justify-center gap-3 py-6 rounded-xl border-2 transition-all duration-200 hover:scale-[1.02] ${isSuggested ? `${style.border} ${style.ring} ring-2` : 'border-slate-600'} bg-slate-700/50 hover:bg-slate-700`}
                  >
                    {isSuggested && (
                      <span className="absolute top-2 right-2 text-xs bg-sky-500 text-white px-2 py-0.5 rounded-full font-medium">
                        Sugerido
                      </span>
                    )}
                    <span className={`w-4 h-4 rounded-full ${style.bg}`} />
                    <span className="text-xl font-bold text-white tracking-wide">{g.nome}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-center text-slate-500 text-sm mt-4">v1.0 — Sistema de Segurança Aeroportuária</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-slate-800 rounded-2xl shadow-xl border border-slate-700 p-6">
          <div className="flex items-center gap-3 mb-6">
            <span className={`w-5 h-5 rounded-full ${GROUP_STYLES[selectedGrupo.nome]?.bg}`} />
            <h2 className="text-xl font-bold text-white">Grupo {selectedGrupo.nome}</h2>
          </div>

          <p className="text-slate-300 font-medium mb-3">Quem está a iniciar o turno?</p>

          {screeners.length === 0 ? (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-4">
              <p className="text-amber-300 text-sm">
                Nenhum screener ativo neste grupo. Aceda ao painel administrativo para adicionar screeners.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {screeners.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedScreener(s.id)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-all duration-150 ${
                    selectedScreener === s.id
                      ? 'bg-sky-500/20 border-sky-500 text-white'
                      : 'bg-slate-700/50 border-slate-600 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${selectedScreener === s.id ? 'bg-sky-500 text-white' : 'bg-slate-600 text-slate-300'}`}>
                      {s.nome.charAt(0).toUpperCase()}
                    </span>
                    {s.nome}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-3 mt-6">
            <button
              onClick={() => setSelectedGrupo(null)}
              className="px-4 py-3 rounded-xl bg-slate-700 text-slate-200 font-medium hover:bg-slate-600 transition-colors"
            >
              Voltar
            </button>
            <button
              disabled={!selectedScreener}
              onClick={() => onLogin(selectedGrupo, selectedScreener)}
              className="flex-1 px-4 py-3 rounded-xl bg-sky-500 text-white font-semibold hover:bg-sky-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Iniciar Turno
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
