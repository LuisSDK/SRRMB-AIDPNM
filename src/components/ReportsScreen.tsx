import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Revista, Grupo, Objeto } from '../lib/supabase';

type Props = { onBack: () => void };

type ReportData = {
  total: number;
  aleatorias: number;
  suspeitas: number;
  porScreener: { nome: string; total: number }[];
  porObjeto: { codigo: string; descricao: string; icone: string; count: number }[];
  porHora: { hora: string; count: number }[];
  porVoo: { voo: string; destino: string; count: number }[];
};

export default function ReportsScreen({ onBack }: Props) {
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [grupoFilter, setGrupoFilter] = useState('all');
  const [rawRevistas, setRawRevistas] = useState<Revista[]>([]);

  useEffect(() => {
    supabase.from('grupos').select('*').order('nome').then(({ data }) => setGrupos(data || []));
  }, []);

  useEffect(() => {
    loadReport();
  }, [period, startDate, endDate, grupoFilter]);

  const getDateRange = (): { start: string; end: string } => {
    const now = new Date();
    if (period === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      return { start: start.toISOString(), end: end.toISOString() };
    }
    if (period === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      return { start: start.toISOString(), end: now.toISOString() };
    }
    if (period === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: start.toISOString(), end: now.toISOString() };
    }
    if (period === 'custom' && startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      return { start: start.toISOString(), end: end.toISOString() };
    }
    return { start: '1970-01-01', end: new Date().toISOString() };
  };

  const loadReport = async () => {
    setLoading(true);
    const { start, end } = getDateRange();

    let query = supabase
      .from('revistas')
      .select('*')
      .gte('criado_em', start)
      .lte('criado_em', end)
      .order('criado_em', { ascending: false });

    if (grupoFilter !== 'all') {
      query = query.eq('grupo_id', grupoFilter);
    }

    const { data: revistas } = await query;
    if (!revistas) {
      setLoading(false);
      return;
    }
    setRawRevistas(revistas as Revista[]);

    const screenerIds = [...new Set(revistas.map((r) => r.screener_id))];
    const { data: screeners } = await supabase
      .from('screeners')
      .select('id, nome')
      .in('id', screenerIds.length > 0 ? screenerIds : ['00000000-0000-0000-0000-000000000000']);
    const screenerMap: Record<string, string> = {};
    (screeners || []).forEach((s) => { screenerMap[s.id] = s.nome; });

    const { data: objetos } = await supabase.from('objetos').select('*');
    const objMap: Record<string, Objeto> = {};
    (objetos || []).forEach((o) => { objMap[o.codigo] = o; });

    const total = revistas.length;
    const aleatorias = revistas.filter((r) => r.motivo === 'ALEATORIO').length;
    const suspeitas = revistas.filter((r) => r.motivo === 'SUSPEITO').length;

    const screenerCount: Record<string, number> = {};
    revistas.forEach((r) => {
      screenerCount[r.screener_id] = (screenerCount[r.screener_id] || 0) + 1;
    });
    const porScreener = Object.entries(screenerCount)
      .map(([id, count]) => ({ nome: screenerMap[id] || '—', total: count }))
      .sort((a, b) => b.total - a.total);

    const objCount: Record<string, number> = {};
    revistas.forEach((r) => {
      (r.objetos_encontrados || []).forEach((codigo: string) => {
        objCount[codigo] = (objCount[codigo] || 0) + 1;
      });
    });
    const porObjeto = Object.entries(objCount)
      .map(([codigo, count]) => ({
        codigo,
        descricao: objMap[codigo]?.descricao || codigo,
        icone: objMap[codigo]?.icone || '📦',
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const horaCount: Record<string, number> = {};
    revistas.forEach((r) => {
      const h = new Date(r.criado_em).getHours();
      const key = `${String(h).padStart(2, '0')}:00`;
      horaCount[key] = (horaCount[key] || 0) + 1;
    });
    const porHora = Object.entries(horaCount)
      .map(([hora, count]) => ({ hora, count }))
      .sort((a, b) => a.hora.localeCompare(b.hora));

    const vooCount: Record<string, { destino: string; count: number }> = {};
    revistas.forEach((r) => {
      if (!vooCount[r.voo]) vooCount[r.voo] = { destino: r.destino, count: 0 };
      vooCount[r.voo].count++;
    });
    const porVoo = Object.entries(vooCount)
      .map(([voo, info]) => ({ voo, destino: info.destino, count: info.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    setData({ total, aleatorias, suspeitas, porScreener, porObjeto, porHora, porVoo });
    setLoading(false);
  };

  const exportCSV = () => {
    if (!rawRevistas.length) return;
    const headers = ['Data/Hora', 'Passageiro', 'Voo', 'Destino', 'Motivo', 'Observação', 'Objetos'];
    const rows = rawRevistas.map((r) => [
      new Date(r.criado_em).toLocaleString('pt-PT'),
      r.nome_passageiro,
      r.voo,
      r.destino,
      r.motivo,
      r.observacao || '',
      (r.objetos_encontrados || []).join('; '),
    ]);
    const csv = [headers, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `revistas_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxHora = data ? Math.max(...data.porHora.map((h) => h.count), 1) : 1;

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="bg-slate-800 border-b border-slate-700 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-white">Relatórios</h1>
          <button onClick={onBack} className="px-4 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-sm font-medium hover:bg-slate-600 transition-colors">
            ← Voltar
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 space-y-4">
        <div className="bg-slate-800 rounded-2xl border border-slate-700 p-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-slate-400 text-xs font-medium mb-1">Período</label>
            <div className="flex gap-1">
              {([
                { key: 'today', label: 'Hoje' },
                { key: 'week', label: '7 dias' },
                { key: 'month', label: 'Mês' },
                { key: 'custom', label: 'Personalizado' },
              ] as const).map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPeriod(p.key)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    period === p.key ? 'bg-sky-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {period === 'custom' && (
            <div className="flex gap-2 items-end">
              <div>
                <label className="block text-slate-400 text-xs font-medium mb-1">De</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white text-sm focus:outline-none focus:border-sky-500" />
              </div>
              <div>
                <label className="block text-slate-400 text-xs font-medium mb-1">Até</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white text-sm focus:outline-none focus:border-sky-500" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-slate-400 text-xs font-medium mb-1">Grupo</label>
            <select
              value={grupoFilter}
              onChange={(e) => setGrupoFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white text-sm focus:outline-none focus:border-sky-500"
            >
              <option value="all">Todos</option>
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>{g.nome}</option>
              ))}
            </select>
          </div>

          <button
            onClick={exportCSV}
            disabled={!rawRevistas.length}
            className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-500 disabled:opacity-40 transition-colors ml-auto"
          >
            Exportar CSV
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-400 animate-pulse">A carregar relatório...</div>
        ) : !data || data.total === 0 ? (
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-8 text-center">
            <p className="text-slate-400">Nenhuma revista encontrada no período selecionado.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-4">
                <p className="text-slate-400 text-sm">Total de Revistas</p>
                <p className="text-3xl font-bold text-white">{data.total}</p>
              </div>
              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-4">
                <p className="text-slate-400 text-sm">Aleatórias</p>
                <p className="text-3xl font-bold text-blue-400">{data.aleatorias}</p>
                <p className="text-slate-500 text-xs">{data.total > 0 ? Math.round((data.aleatorias / data.total) * 100) : 0}%</p>
              </div>
              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-4">
                <p className="text-slate-400 text-sm">Suspeitas</p>
                <p className="text-3xl font-bold text-red-400">{data.suspeitas}</p>
                <p className="text-slate-500 text-xs">{data.total > 0 ? Math.round((data.suspeitas / data.total) * 100) : 0}%</p>
              </div>
              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-4">
                <p className="text-slate-400 text-sm">Itens Encontrados</p>
                <p className="text-3xl font-bold text-amber-400">{data.porObjeto.reduce((s, o) => s + o.count, 0)}</p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
                <h3 className="text-white font-bold mb-3">Revistas por Screener</h3>
                {data.porScreener.length === 0 ? (
                  <p className="text-slate-500 text-sm">Sem dados.</p>
                ) : (
                  <div className="space-y-2">
                    {data.porScreener.map((s, i) => {
                      const max = data.porScreener[0].total || 1;
                      return (
                        <div key={i} className="flex items-center gap-3">
                          <span className="text-slate-300 text-sm w-32 truncate">{s.nome}</span>
                          <div className="flex-1 bg-slate-700 rounded-full h-6 overflow-hidden">
                            <div className="bg-sky-500 h-full rounded-full flex items-center justify-end pr-2 transition-all duration-500" style={{ width: `${(s.total / max) * 100}%` }}>
                              <span className="text-white text-xs font-bold">{s.total}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
                <h3 className="text-white font-bold mb-3">Itens Proibidos Encontrados</h3>
                {data.porObjeto.length === 0 ? (
                  <p className="text-slate-500 text-sm">Nenhum item encontrado.</p>
                ) : (
                  <div className="space-y-2">
                    {data.porObjeto.map((o, i) => (
                      <div key={i} className="flex items-center justify-between bg-slate-700/40 rounded-xl px-3 py-2">
                        <span className="text-slate-200 text-sm flex items-center gap-2">
                          <span className="text-lg">{o.icone}</span>
                          {o.descricao}
                          <span className="text-slate-500 text-xs font-mono">{o.codigo}</span>
                        </span>
                        <span className="text-amber-400 font-bold">{o.count}×</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
                <h3 className="text-white font-bold mb-3">Revistas por Hora</h3>
                {data.porHora.length === 0 ? (
                  <p className="text-slate-500 text-sm">Sem dados.</p>
                ) : (
                  <div className="flex items-end gap-1 h-32">
                    {data.porHora.map((h, i) => (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1">
                        <div className="w-full bg-sky-500/70 rounded-t hover:bg-sky-500 transition-colors" style={{ height: `${(h.count / maxHora) * 100}%` }} title={`${h.hora}: ${h.count} revistas`} />
                        <span className="text-slate-500 text-xs">{h.hora.split(':')[0]}h</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
                <h3 className="text-white font-bold mb-3">Top 10 Voos</h3>
                {data.porVoo.length === 0 ? (
                  <p className="text-slate-500 text-sm">Sem dados.</p>
                ) : (
                  <div className="space-y-2">
                    {data.porVoo.map((v, i) => (
                      <div key={i} className="flex items-center justify-between bg-slate-700/40 rounded-xl px-3 py-2">
                        <span className="text-slate-200 text-sm">
                          <span className="font-mono font-bold">{v.voo}</span> → {v.destino}
                        </span>
                        <span className="text-slate-400 text-sm">{v.count} revistas</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
