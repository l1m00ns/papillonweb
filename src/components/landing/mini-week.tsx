import { cn } from "@/lib/utils";

interface MiniBlock {
  subject: string;
  color: string;
  height: string;
  canceled?: boolean;
}

const DAYS: Array<{ label: string; blocks: MiniBlock[] }> = [
  {
    label: "Lun",
    blocks: [
      { subject: "Maths", color: "#3A56D0", height: "h-12" },
      { subject: "Français", color: "#DD004A", height: "h-10" },
      { subject: "Anglais", color: "#7600CA", height: "h-8" },
    ],
  },
  {
    label: "Mar",
    blocks: [
      { subject: "PC", color: "#009EC5", height: "h-9" },
      { subject: "SES", color: "#E8901C", height: "h-12" },
      { subject: "EPS", color: "#DA2400", height: "h-7" },
    ],
  },
  {
    label: "Mer",
    blocks: [
      { subject: "Maths", color: "#3A56D0", height: "h-9" },
      { subject: "Français", color: "#DD004A", height: "h-9" },
      { subject: "Anglais", color: "#7600CA", height: "h-8" },
    ],
  },
  {
    label: "Jeu",
    blocks: [
      { subject: "NSI", color: "#2DB9D8", height: "h-12" },
      { subject: "SES", color: "#E8901C", height: "h-10" },
      { subject: "HG", color: "#DD6B00", height: "h-8" },
    ],
  },
  {
    label: "Ven",
    blocks: [
      { subject: "SVT", color: "#12BB67", height: "h-9" },
      { subject: "Maths", color: "#3A56D0", height: "h-9" },
      { subject: "Anglais", color: "#7600CA", height: "h-7", canceled: true },
    ],
  },
];

interface MiniWeekGridProps {
  className?: string;
  detailed?: boolean;
}

/** Mini grille hebdomadaire décorative (illustrations et aperçu produit). */
export function MiniWeekGrid({ className, detailed = false }: MiniWeekGridProps) {
  return (
    <div className={cn("grid grid-cols-5 gap-1.5 sm:gap-2.5", className)} aria-hidden>
      {DAYS.map((day) => (
        <div key={day.label} className="flex min-w-0 flex-col gap-1.5">
          <span className={cn("text-center font-medium text-muted", detailed ? "text-[0.7rem]" : "text-[0.62rem]")}>
            {day.label}
          </span>
          <div className="flex flex-col gap-1.5">
            {day.blocks.map((block, index) => (
              <div
                key={`${block.subject}-${index}`}
                className={cn(
                  "relative overflow-hidden rounded-lg px-1.5 py-1 text-[0.62rem] leading-tight font-semibold text-white shadow-sm",
                  block.height,
                  block.canceled && "opacity-45",
                )}
                style={{
                  background: `linear-gradient(160deg, ${block.color}, color-mix(in srgb, ${block.color} 72%, #000))`,
                }}
              >
                <span className="block truncate">{block.subject}</span>
                {block.canceled && (
                  <span className="absolute inset-0 grid place-items-center text-[0.55rem] font-bold tracking-wide uppercase">
                    Annulé
                  </span>
                )}
                {detailed && <span className="mt-0.5 block h-0.5 w-5 rounded-full bg-white/40" />}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
