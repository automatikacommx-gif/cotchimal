import React from 'react';
import {
  FileStack,
  Flag,
  Gift,
  Layers,
  LayoutGrid,
  Printer,
  Scissors,
  Shirt,
  Signpost,
  Sparkles,
  Tent,
  Wrench,
} from 'lucide-react';
import {
  COMMERCIAL_SECTIONS,
  CommercialSectionId,
} from '../data/commercialSections';

interface CommercialSectionBarProps {
  activeSection: CommercialSectionId;
  counts: Record<CommercialSectionId, number>;
  onSelect: (section: CommercialSectionId) => void;
}

const SECTION_ICONS: Record<CommercialSectionId, React.ComponentType<{ className?: string }>> = {
  all: LayoutGrid,
  lonas: Flag,
  viniles: Layers,
  rigidos: Signpost,
  metales_vial: Wrench,
  dtf_textil: Sparkles,
  digital_laser: Printer,
  offset: FileStack,
  estructuras: Tent,
  playeras: Shirt,
  promocionales: Gift,
  acabados_otros: Scissors,
};

export const CommercialSectionBar: React.FC<CommercialSectionBarProps> = ({
  activeSection,
  counts,
  onSelect,
}) => {
  return (
    <div className="flex flex-nowrap overflow-x-auto pb-1.5 -mx-1 px-1 gap-2 sm:flex-wrap sm:overflow-visible sm:pb-0 sm:mx-0 sm:px-0 items-center">
      {COMMERCIAL_SECTIONS.map((section) => {
        const Icon = SECTION_ICONS[section.id];
        const isActive = activeSection === section.id;
        const count = counts[section.id] ?? 0;

        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onSelect(section.id)}
            aria-pressed={isActive}
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isActive
                ? 'bg-[#166534] text-white border-[#166534] shadow-sm'
                : 'bg-[#F8FAF8] hover:bg-[#EFF5F0] text-slate-700 border-[#DEE4DF] hover:border-[#B7C9BC]'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-[#166534]'}`} />
            <span className="whitespace-nowrap">{section.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${
                isActive
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-slate-500 border border-slate-200'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
};
