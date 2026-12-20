import { useMemo, useState } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { getAvailableLocations, getCamps } from '../lib/store';
import { CAMP_TYPES } from '../lib/format';
import { CampCard } from './CampCard';

interface CampsPageProps {
  onNavigate: (path: string) => void;
}

export function CampsPage({ onNavigate }: CampsPageProps) {
  const [query, setQuery] = useState('');
  const [campType, setCampType] = useState('');
  const [location, setLocation] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [upcomingOnly, setUpcomingOnly] = useState(false);

  const locations = useMemo(() => getAvailableLocations(), []);
  const camps = useMemo(
    () =>
      getCamps({
        q: query,
        type: campType,
        location,
        date: dateFilter,
        upcoming: upcomingOnly,
      }),
    [query, campType, location, dateFilter, upcomingOnly]
  );

  const hasFilters = Boolean(query || campType || location || dateFilter || upcomingOnly);

  const resetFilters = () => {
    setQuery('');
    setCampType('');
    setLocation('');
    setDateFilter('');
    setUpcomingOnly(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#10231F]">
          Browse health camps
        </h1>
        <p className="text-sm text-[#52645F] mt-1.5">
          Search verified camps by specialty, city, or date and reserve a free digital token.
        </p>
      </div>

      {/* Filter toolbar */}
      <div className="bg-white border border-[#DDE5E2] rounded-xl p-4 sm:p-5 mb-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#52645F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search camp name, city, or service..."
              className="w-full h-11 pl-10 pr-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg text-[#10231F] placeholder:text-[#748781] focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-label="Filter by city"
              className="w-full h-11 px-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg text-[#10231F] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="">All cities</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
              className="w-full h-11 px-3 text-sm bg-[#F7F9F8] border border-[#DDE5E2] rounded-lg text-[#10231F] font-mono tabular-nums focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2 flex items-center">
            <label className="inline-flex items-center gap-2 text-sm text-[#10231F] cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={upcomingOnly}
                onChange={(e) => setUpcomingOnly(e.target.checked)}
                className="w-4 h-4 accent-[#0F766E] rounded"
              />
              <span className="whitespace-nowrap">Upcoming only</span>
            </label>
          </div>
        </div>

        {/* Interactive segmented type filter controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EDF2F0]">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F3] rounded-lg">
            {['', ...CAMP_TYPES].map((type) => {
              const active = campType === type;
              return (
                <button
                  key={type || 'all'}
                  type="button"
                  onClick={() => setCampType(type)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#10231F] shadow-sm'
                      : 'text-[#52645F] hover:text-[#10231F]'
                  }`}
                >
                  {type || 'All'}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4 text-xs text-[#52645F]">
            <span className="font-mono tabular-nums">
              {camps.length} {camps.length === 1 ? 'camp' : 'camps'} shown
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {camps.length === 0 ? (
        <div className="bg-white border border-[#DDE5E2] rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-[#10231F] mb-1">
            No matching camps found
          </h2>
          <p className="text-sm text-[#52645F] mb-5">
            Try clearing your search term or selecting a different city or specialty.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
          >
            Show All Camps
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {camps.map((camp) => (
            <CampCard
              key={camp.id}
              camp={camp}
              onSelect={(id) => onNavigate(`/camp/${id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
