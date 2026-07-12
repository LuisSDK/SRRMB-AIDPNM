import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Grupo, Screener, Objeto, Revista } from '../lib/supabase';

type Props = {
  grupo: Grupo;
  screener: Screener;
  onTrocarScreener: () => void;
  onVerRelatorios: () => void;
  onVerAdmin: () => void;
  onLogout: () => void;
};

const GROUP_COLORS: Record<string, string> = {
  ALFA: 'bg-red-500',
  BRAVO: 'bg-blue-500',
  CHARLIE: 'bg-green-500',
  DELTA: 'bg-amber-500',
};

export default function ScreeningForm({ grupo, screener, onTrocarScreener, onVerRelatorios, onVerAdmin, onLogout }: Props) {
  const [objetos, setObjetos] = useState<Objeto[]>([]);
  const [nomePassageiro, setNomePassageiro] = useState('');
  const [voo, setVoo] = useState('');
  const [destino, setDestino] = useState('');
  const [motivo, setMotivo] = useState<'ALEATORIO' | 'SUSPEITO' | ''>('');
  const [observacao, setObservacao] = useState('');
  const [objetosSel, setObjetosSel] = useState<string[]>([]);
  const [qrRaw, setQrRaw] = useState('');
  const [codigoInput, setCodigoInput] = useState('');
  const [recentRevistas, setRecentRevistas] = useState<Revista[]>([]);
  const [recentScreeners, setRecentScreeners] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [now, setNow] = useState(new Date());
  const [showAllObjetos, setShowAllObjetos] = useState(false);
  const qrRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    loadObjetos();
    loadRecent();
  }, []);

  const loadObjetos = async () => {
    const { data } = await supabase
      .from('objetos')
      .select('*')
      .eq('ativo', true)
      .order('descricao', { ascending: true });
    setObjetos(data || []);
  };

  const loadRecent = async () => {
    const { data } = await supabase
      .from('revistas')
      .select('*')
      .order('criado_em', { ascending: false })
      .limit(5);
    if (data) {
      setRecentRevistas(data as Revista[]);
      const screenerIds = [...new Set(data.map((r) => r.screener_id))];
      if (screenerIds.length > 0) {
        const { data: scr } = await supabase
          .from('screeners')
          .select('id, nome')
          .in('id', screenerIds);
        const map: Record<string, string> = {};
        (scr || []).forEach((s) => { map[s.id] = s.nome; });
        setRecentScreeners(map);
      }
    }
  };

  const resetForm = useCallback(() => {
    setNomePassageiro('');
    setVoo('');
    setDestino('');
    setMotivo('');
    setObservacao('');
    setObjetosSel([]);
    setQrRaw('');
    setCodigoInput('');
    setTimeout(() => qrRef.current?.focus(), 100);
  }, []);

  const handleQrChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQrRaw(val);
    if (val.includes(',')) {
      const parts = val.split(',');
      if (parts.length >= 3) {
        setNomePassageiro(parts[0].trim());
        setVoo(parts[1].trim());
        setDestino(parts[2].trim());
      }
    } else if (val.startsWith('M1')) {
      const nameMatch = val.match(/M1([A-Z]+\/[A-Z]+)/);
      if (nameMatch) {
        const nameParts = nameMatch[1].split('/');
        setNomePassageiro(`${nameParts[1]} ${nameParts[0]}`.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));
      }
      const flightMatch = val.match(/(\d{3,4})\s*[A-Z]{0,2}/);
      if (flightMatch) setVoo(flightMatch[1]);
      const destMatch = val.match(/([A-Z]{3})\s*\d/);
      if (destMatch) setDestino(destMatch[1]);
    }
  };

  const handleQrKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && qrRaw) {
      e.preventDefault();
      document.getElementById('motivo-aleatorio')?.focus();
    }
  };

  const handleCodigoKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && codigoInput) {
      e.preventDefault();
      const found = objetos.find((o) => o.codigo === codigoInput.trim());
      if (found && !objetosSel.includes(found.id)) {
        setObjetosSel([...objetosSel, found.id]);
      }
      setCodigoInput('');
    }
  };

  const toggleObjeto = (objId: string) => {
    setObjetosSel((prev) =>
      prev.includes(objId) ? prev.filter((id) => id !== objId) : [...prev, objId]
    );
  };

  const handleSave = async () => {
    if (!nomePassageiro || !voo || !destino || !motivo) return;
    setSaving(true);
    const selectedObjetos = objetos.filter((o) => objetosSel.includes(o.id));
    const obsText = [
      ...selectedObjetos.map((o) => `${o.codigo} - ${o.descricao}`),
      observacao,
    ].filter(Boolean).join(' | ');

    await supabase.from('revistas').insert({
      grupo_id: grupo.id,
      screener_id: screener.id,
      nome_passageiro: nomePassageiro,
      voo: voo.toUpperCase(),
      destino: destino.toUpperCase(),
      motivo,
      observacao: obsText || null,
      objetos_encontrados: selectedObjetos.map((o) => o.codigo),
      qr_raw: qrRaw || null,
    });

    setSaving(false);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1500);
    resetForm();
    loadRecent();
  };

  const canSave = nomePassageiro && voo && destino && motivo && !saving;
  const grupoColor = GROUP_COLORS[grupo.nome] || 'bg-slate-500';
  const visibleObjetos = showAllObjetos ? objetos : objetos.slice(0, 8);

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="bg-slate-800 border-b border-slate-700 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <span className={`w-4 h-4 rounded-full ${grupoColor}`} />
            <div>
              <span className="text-white font-bold text-lg">Grupo {grupo.nome}</span>
              <span className="text-slate-400 mx-2">|</span>
              <span className="text-slate-200">{screener.nome}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-300 font-mono text-sm tabular-nums hidden sm:inline">
              {now.toLocaleTimeString('pt-PT')} | {now.toLocaleDateString('pt-PT')}
            </span>
            <button onClick={onTrocarScreener} className="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-sm font-medium hover:bg-slate-600 transition-colors flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 3a7 7 0 00-7 7c0 5 7 11 7 11s7-6 7-11a7 7 0 00-7-7z" /></svg>
              Trocar
            </button>
            <button onClick={onVerRelatorios} className="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-sm font-medium hover:bg-slate-600 transition-colors">
              Relatórios
            </button>
            <button onClick={onVerAdmin} className="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-sm font-medium hover:bg-slate-600 transition-colors">
              Admin
            </button>
            <button onClick={onLogout} className="px-3 py-1.5 rounded-lg bg-red-900/50 text-red-300 text-sm font-medium hover:bg-red-800 transition-colors">
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          {savedFlash && (
            <div className="bg-green-500/20 border border-green-500/40 rounded-xl p-3 text-green-300 font-medium text-center animate-pulse">
              Revista guardada com sucesso!
            </div>
          )}

          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <label className="block text-slate-400 text-sm font-medium mb-2">
              Ler QR Code (cartão de embarque) ou digitar manualmente
            </label>
            <div className="flex gap-2">
              <input
                ref={qrRef}
                type="text"
                value={qrRaw}
                onChange={handleQrChange}
                onKeyDown={handleQrKeyDown}
                placeholder="Aponte o leitor para o QR Code..."
                className="flex-1 px-4 py-3 rounded-xl bg-slate-900 border border-slate-600 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-lg font-mono"
                autoFocus
              />
              {qrRaw && (
                <button
                  onClick={() => { setQrRaw(''); resetForm(); }}
                  className="px-3 rounded-xl bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 text-sm font-medium mb-1">Nome do Passageiro</label>
                <input
                  type="text"
                  value={nomePassageiro}
                  onChange={(e) => setNomePassageiro(e.target.value)}
                  placeholder="Nome completo"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-600 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm font-medium mb-1">Número do Voo</label>
                <input
                  type="text"
                  value={voo}
                  onChange={(e) => setVoo(e.target.value)}
                  placeholder="Ex: TP1567"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-600 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 uppercase"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-400 text-sm font-medium mb-1">Destino</label>
              <input
                type="text"
                value={destino}
                onChange={(e) => setDestino(e.target.value)}
                placeholder="Ex: LISBOA"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-600 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 uppercase"
              />
            </div>
          </div>

          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <label className="block text-slate-400 text-sm font-medium mb-3">Motivo da Revista</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                id="motivo-aleatorio"
                onClick={() => setMotivo('ALEATORIO')}
                className={`py-5 rounded-xl border-2 font-bold text-lg transition-all duration-150 ${
                  motivo === 'ALEATORIO'
                    ? 'bg-blue-500/20 border-blue-500 text-blue-300 ring-2 ring-blue-400'
                    : 'bg-slate-700/50 border-slate-600 text-slate-300 hover:bg-slate-700'
                }`}
              >
                ALEATÓRIO
              </button>
              <button
                onClick={() => setMotivo('SUSPEITO')}
                className={`py-5 rounded-xl border-2 font-bold text-lg transition-all duration-150 ${
                  motivo === 'SUSPEITO'
                    ? 'bg-red-500/20 border-red-500 text-red-300 ring-2 ring-red-400'
                    : 'bg-slate-700/50 border-slate-600 text-slate-300 hover:bg-slate-700'
                }`}
              >
                SUSPEITO
              </button>
            </div>
          </div>

          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5 space-y-4">
            <div>
              <label className="block text-slate-400 text-sm font-medium mb-2">
                Observação — Itens Encontrados (digite o código de 4 dígitos ou clique no ícone)
              </label>
              <input
                type="text"
                value={codigoInput}
                onChange={(e) => setCodigoInput(e.target.value)}
                onKeyDown={handleCodigoKeyDown}
                placeholder="Digite o código de 4 dígitos..."
                maxLength={4}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-600 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 font-mono text-lg tracking-widest"
              />
            </div>

            {objetos.length > 0 && (
              <div>
                <p className="text-slate-400 text-sm mb-2">Itens rápidos:</p>
                <div className="flex flex-wrap gap-2">
                  {visibleObjetos.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => toggleObjeto(o.id)}
                      className={`px-3 py-2 rounded-xl border text-sm font-medium transition-all duration-150 flex items-center gap-1.5 ${
                        objetosSel.includes(o.id)
                          ? 'bg-amber-500/20 border-amber-500 text-amber-300 ring-1 ring-amber-400'
                          : 'bg-slate-700/50 border-slate-600 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      <span className="text-lg">{o.icone}</span>
                      <span>{o.descricao}</span>
                      <span className="text-xs text-slate-400 font-mono">{o.codigo}</span>
                    </button>
                  ))}
                  {objetos.length > 8 && (
                    <button
                      onClick={() => setShowAllObjetos(!showAllObjetos)}
                      className="px-3 py-2 rounded-xl border border-slate-600 bg-slate-700/50 text-slate-200 hover:bg-slate-700 text-sm font-medium"
                    >
                      {showAllObjetos ? '− Menos' : '+ Mais'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {objetosSel.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                <p className="text-amber-300 text-sm font-medium mb-1">Itens selecionados:</p>
                <div className="flex flex-wrap gap-1.5">
                  {objetosSel.map((id) => {
                    const obj = objetos.find((o) => o.id === id);
                    return obj ? (
                      <span key={id} className="bg-amber-500/20 text-amber-200 px-2 py-1 rounded-lg text-sm flex items-center gap-1">
                        {obj.icone} {obj.codigo} - {obj.descricao}
                        <button onClick={() => toggleObjeto(id)} className="ml-1 text-amber-400 hover:text-amber-200">×</button>
                      </span>
                    ) : null;
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-slate-400 text-sm font-medium mb-1">Observação adicional (opcional)</label>
              <textarea
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Descreva o que encontrou..."
                rows={2}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-600 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 resize-none"
              />
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={!canSave}
            className="w-full py-4 rounded-xl bg-sky-500 text-white font-bold text-lg hover:bg-sky-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-lg shadow-sky-900/30"
          >
            {saving ? 'A guardar...' : 'GUARDAR REVISTA'}
          </button>
        </div>

        <div className="space-y-4">
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h3 className="text-white font-bold mb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              Últimas Revistas
            </h3>
            {recentRevistas.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-6">Nenhuma revista registada ainda.</p>
            ) : (
              <div className="space-y-2">
                {recentRevistas.map((r) => (
                  <div key={r.id} className="bg-slate-700/40 rounded-xl p-3 border border-slate-700">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-slate-300 text-xs font-mono">
                        {new Date(r.criado_em).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${r.motivo === 'SUSPEITO' ? 'bg-red-500/20 text-red-300' : 'bg-blue-500/20 text-blue-300'}`}>
                        {r.motivo}
                      </span>
                    </div>
                    <p className="text-white text-sm font-medium truncate">{r.nome_passageiro}</p>
                    <p className="text-slate-400 text-xs">{r.voo} → {r.destino}</p>
                    {r.observacao && (
                      <p className="text-amber-300 text-xs mt-1 truncate">{r.observacao}</p>
                    )}
                    <p className="text-slate-500 text-xs mt-1">Por: {recentScreeners[r.screener_id] || '—'}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
