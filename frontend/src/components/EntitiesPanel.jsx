import { useState } from 'react';
import { Users, Building2, MapPin, Calendar, Hash, Layers } from 'lucide-react';

const CATEGORY_META = {
  Person: {
    color:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
    Icon: Users,
  },
  Organization: {
    color:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70',
    Icon: Building2,
  },
  Location: {
    color:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    Icon: MapPin,
  },
  Date: {
    color:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    Icon: Calendar,
  },
  Metric: {
    color:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/70',
    Icon: Hash,
  },
};

export default function EntitiesPanel({ entities, onSelectCitation }) {
  const [activeCategory, setActiveCategory] = useState('All');

  if (!entities || entities.length === 0) return null;

  const availableCategories = ['All', ...Object.keys(CATEGORY_META).filter((cat) =>
    entities.some((e) => e.category === cat)
  )];

  const filtered =
    activeCategory === 'All'
      ? entities
      : entities.filter((e) => e.category === activeCategory);

  return (
    <section className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center">
          <Layers className="w-4 h-4 mr-2 text-indigo-600 dark:text-indigo-400" />
          Key Entities &amp; Figures
        </h3>

        <div className="flex flex-wrap gap-1.5">
          {availableCategories.map((cat) => {
            const count =
              cat === 'All'
                ? entities.length
                : entities.filter((e) => e.category === cat).length;
            const isSelected = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-4 font-bold">Entity / Figure</th>
              <th className="py-2.5 px-4 font-bold">Type</th>
              <th className="py-2.5 px-4 font-bold">Context</th>
              <th className="py-2.5 px-4 font-bold text-right">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
            {filtered.map((item, idx) => {
              const meta = CATEGORY_META[item.category] || CATEGORY_META.Metric;
              const CatIcon = meta.Icon;
              return (
                <tr
                  key={idx}
                  className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/80 transition-colors"
                >
                  <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    {item.name}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md border ${meta.color}`}
                    >
                      <CatIcon className="w-3 h-3" />
                      {item.category}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 dark:group-hover:text-slate-100 text-xs sm:text-sm">
                    {item.role_or_context}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {item.paragraph_id && (
                      <button
                        type="button"
                        onClick={() => onSelectCitation?.(item.paragraph_id)}
                        className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-200 hover:bg-blue-600 hover:text-white transition-colors"
                      >
                        P{item.paragraph_id}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}