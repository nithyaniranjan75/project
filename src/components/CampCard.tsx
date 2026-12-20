import { ArrowUpRight } from 'lucide-react';
import type { CampView } from '../types/healthcamp';
import { formatDisplayDate, formatTimeRange, getCampImage } from '../lib/format';
import { CampImage } from './CampImage';

interface CampCardProps {
  camp: CampView;
  onSelect: (campId: number) => void;
}

export function CampCard({ camp, onSelect }: CampCardProps) {
  const pct = camp.capacity > 0 ? Math.min(100, Math.round((camp.booked / camp.capacity) * 100)) : 0;
  const isFull = camp.slots <= 0;

  return (
    <article className="group flex flex-col bg-white border border-[#DDE5E2] rounded-xl overflow-hidden transition-colors hover:border-[#0F766E]/40">
      <button
        type="button"
        onClick={() => onSelect(camp.id)}
        className="block w-full aspect-[4/3] overflow-hidden bg-[#E7F0EE] text-left cursor-pointer"
      >
        <CampImage
          src={getCampImage(camp.camp_type)}
          alt={`${camp.camp_name} in ${camp.location}`}
          fallbackLabel={camp.camp_type}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </button>

      <div className="flex flex-col flex-1 p-5">
        <p className="text-xs font-medium text-[#52645F] flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-2">
          <span>{camp.camp_type}</span>
          <span aria-hidden="true">·</span>
          <span>{camp.location}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatDisplayDate(camp.camp_date)}</span>
        </p>

        <h3 className="text-lg font-semibold text-[#10231F] leading-snug mb-2">
          <button
            type="button"
            onClick={() => onSelect(camp.id)}
            className="text-left hover:text-[#0F766E] transition-colors cursor-pointer"
          >
            {camp.camp_name}
          </button>
        </h3>

        <p className="text-sm text-[#52645F] leading-relaxed line-clamp-2 mb-5">
          {camp.description}
        </p>

        <div className="mt-auto pt-4 border-t border-[#EDF2F0]">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className={isFull ? 'font-medium text-[#B91C1C]' : 'font-medium text-[#10231F]'}>
              {isFull ? 'Camp Full' : `${camp.slots} slots left`}
            </span>
            <span className="font-mono tabular-nums text-[#52645F]">
              {camp.booked}/{camp.capacity} booked
            </span>
          </div>

          <div className="h-1.5 w-full bg-[#EDF2F0] rounded-full overflow-hidden mb-4">
            <div
              className={`h-full rounded-full transition-all ${
                isFull ? 'bg-[#B91C1C]' : 'bg-[#0F766E]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[#52645F] truncate">
              {formatTimeRange(camp.start_time, camp.end_time)}
            </span>
            <button
              type="button"
              onClick={() => onSelect(camp.id)}
              className="inline-flex items-center gap-1 text-sm font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Details
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
