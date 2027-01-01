import type { ActionKind, BadgeTier, Branch } from "./types";
import type { PrologueSizeSpec } from "./catalogs";

interface SpriteProps {
  size?: number;
  className?: string;
}

export function SproutPixelEmblem({ size = 24, className }: SpriteProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
    >
      <rect x="4" y="12" width="8" height="2" fill="#8B5E3C" />
      <rect x="5" y="11" width="6" height="1" fill="#A97852" />
      <rect x="7" y="6" width="2" height="5" fill="#2E7D4F" />
      <rect x="3" y="4" width="4" height="3" fill="#6FCF97" />
      <rect x="4" y="3" width="2" height="1" fill="#9AE6B4" />
      <rect x="4" y="6" width="3" height="1" fill="#3B9B64" />
      <rect x="9" y="4" width="4" height="3" fill="#6FCF97" />
      <rect x="10" y="3" width="2" height="1" fill="#9AE6B4" />
      <rect x="9" y="6" width="3" height="1" fill="#3B9B64" />
    </svg>
  );
}

export function CharacterPixelAvatar({
  kind,
  size = 36,
}: {
  kind: "child" | "pregnancy";
  size?: number;
}) {
  if (kind === "pregnancy") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <rect width="16" height="16" rx="3" fill="#23372B" />
        <rect x="5" y="9" width="6" height="4" fill="#A97852" />
        <rect x="6" y="10" width="4" height="2" fill="#C9966B" />
        <rect x="7" y="6" width="2" height="3" fill="#6FCF97" />
        <rect x="5" y="4" width="2" height="2" fill="#9AE6B4" />
        <rect x="9" y="4" width="2" height="2" fill="#9AE6B4" />
        <rect x="7" y="2" width="2" height="1" fill="#F6E05E" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect width="16" height="16" rx="3" fill="#1F3328" />
      {/* Hair (light brown) */}
      <rect x="4" y="2" width="8" height="3" fill="#A57848" />
      <rect x="3" y="4" width="2" height="2" fill="#A57848" />
      <rect x="11" y="4" width="2" height="2" fill="#A57848" />
      {/* Face */}
      <rect x="4" y="5" width="8" height="6" fill="#F4C7A1" />
      {/* Eyes */}
      <rect x="5" y="7" width="2" height="2" fill="#1D2621" />
      <rect x="9" y="7" width="2" height="2" fill="#1D2621" />
      {/* Smile & rosy cheeks */}
      <rect x="4" y="9" width="1" height="1" fill="#E8927C" />
      <rect x="11" y="9" width="1" height="1" fill="#E8927C" />
      <rect x="7" y="9" width="2" height="1" fill="#A0523D" />
      {/* Tunic */}
      <rect x="4" y="11" width="8" height="4" fill="#46A86E" />
      <rect x="6" y="11" width="4" height="2" fill="#6FCF97" />
    </svg>
  );
}

export function PrologueProduceSprite({
  spriteId,
  size = 56,
}: {
  spriteId: PrologueSizeSpec["spriteId"];
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {spriteId === "seed" && (
        <>
          <rect x="6" y="7" width="4" height="4" fill="#C49A6C" />
          <rect x="7" y="6" width="2" height="1" fill="#E6C39C" />
          <rect x="7" y="4" width="1" height="2" fill="#6FCF97" />
        </>
      )}
      {spriteId === "raspberry" && (
        <>
          <rect x="6" y="3" width="4" height="2" fill="#52B788" />
          <rect x="5" y="5" width="6" height="6" fill="#D94862" />
          <rect x="4" y="6" width="8" height="4" fill="#E66078" />
          <rect x="6" y="11" width="4" height="2" fill="#B8324B" />
          <rect x="6" y="6" width="1" height="1" fill="#FF9EB0" />
          <rect x="9" y="8" width="1" height="1" fill="#FF9EB0" />
        </>
      )}
      {spriteId === "lime" && (
        <>
          <rect x="7" y="2" width="3" height="2" fill="#2E7D4F" />
          <rect x="4" y="5" width="8" height="7" fill="#74C655" />
          <rect x="5" y="4" width="6" height="9" fill="#8CE06C" />
          <rect x="6" y="6" width="2" height="2" fill="#C5F5B0" />
        </>
      )}
      {spriteId === "avocado" && (
        <>
          <rect x="6" y="2" width="4" height="3" fill="#3A6B35" />
          <rect x="4" y="5" width="8" height="8" fill="#3A6B35" />
          <rect x="5" y="4" width="6" height="9" fill="#A7D46F" />
          <rect x="6" y="7" width="4" height="4" fill="#7F4F24" />
          <rect x="7" y="8" width="1" height="1" fill="#B07D4F" />
        </>
      )}
      {spriteId === "banana" && (
        <>
          <rect x="11" y="2" width="2" height="2" fill="#7F5539" />
          <rect x="9" y="4" width="3" height="4" fill="#F4D35E" />
          <rect x="7" y="7" width="4" height="4" fill="#F4D35E" />
          <rect x="3" y="10" width="6" height="3" fill="#EEB932" />
          <rect x="8" y="6" width="2" height="3" fill="#FFF099" />
        </>
      )}
      {spriteId === "corn" && (
        <>
          <rect x="5" y="3" width="6" height="8" fill="#F4C430" />
          <rect x="6" y="2" width="4" height="2" fill="#FFE066" />
          <rect x="4" y="7" width="2" height="6" fill="#52B788" />
          <rect x="10" y="7" width="2" height="6" fill="#52B788" />
          <rect x="6" y="11" width="4" height="3" fill="#3B9B64" />
        </>
      )}
      {spriteId === "eggplant" && (
        <>
          <rect x="6" y="2" width="4" height="2" fill="#52B788" />
          <rect x="5" y="4" width="6" height="9" fill="#6A357A" />
          <rect x="4" y="7" width="8" height="5" fill="#572966" />
          <rect x="6" y="6" width="1" height="3" fill="#9D6BB0" />
        </>
      )}
      {spriteId === "mango_squash" && (
        <>
          <rect x="7" y="1" width="2" height="2" fill="#6B8E4E" />
          <rect x="5" y="3" width="6" height="5" fill="#E59A46" />
          <rect x="4" y="8" width="8" height="6" fill="#D9822B" />
          <rect x="6" y="4" width="2" height="4" fill="#F6BA6F" />
          <rect x="5" y="9" width="2" height="3" fill="#F6BA6F" />
        </>
      )}
      {spriteId === "pumpkin" && (
        <>
          <rect x="7" y="2" width="2" height="2" fill="#4E8A57" />
          <rect x="3" y="4" width="10" height="9" fill="#D96B27" />
          <rect x="5" y="4" width="6" height="9" fill="#EE8438" />
          <rect x="7" y="4" width="2" height="9" fill="#F7A05B" />
        </>
      )}
    </svg>
  );
}

export function BranchPixelIcon({
  branch,
  size = 22,
}: {
  branch: Branch;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {branch === "movement" && (
        <>
          {/* Winged boot */}
          <rect x="5" y="4" width="4" height="6" fill="#4CC98A" />
          <rect x="5" y="10" width="8" height="3" fill="#35A46C" />
          <rect x="2" y="5" width="3" height="2" fill="#B8F5D4" />
          <rect x="3" y="7" width="2" height="1" fill="#B8F5D4" />
          <rect x="5" y="13" width="8" height="1" fill="#1F6340" />
        </>
      )}
      {branch === "cognitive" && (
        <>
          {/* Crystal / star of curiosity */}
          <rect x="7" y="2" width="2" height="12" fill="#63B3ED" />
          <rect x="2" y="7" width="12" height="2" fill="#63B3ED" />
          <rect x="5" y="5" width="6" height="6" fill="#90CDF4" />
          <rect x="7" y="7" width="2" height="2" fill="#EBF8FF" />
        </>
      )}
      {branch === "social" && (
        <>
          {/* Pixel heart */}
          <rect x="3" y="4" width="4" height="4" fill="#F687B3" />
          <rect x="9" y="4" width="4" height="4" fill="#F687B3" />
          <rect x="2" y="5" width="12" height="4" fill="#ED64A6" />
          <rect x="4" y="9" width="8" height="2" fill="#ED64A6" />
          <rect x="6" y="11" width="4" height="2" fill="#D53F8C" />
          <rect x="4" y="5" width="2" height="1" fill="#FED7E2" />
        </>
      )}
      {branch === "language" && (
        <>
          {/* Speech note bubble */}
          <rect x="2" y="3" width="12" height="8" fill="#F6AD55" />
          <rect x="4" y="11" width="3" height="2" fill="#DD8B2A" />
          <rect x="5" y="5" width="2" height="4" fill="#2D2318" />
          <rect x="7" y="5" width="4" height="1" fill="#2D2318" />
          <rect x="9" y="6" width="2" height="3" fill="#2D2318" />
        </>
      )}
      {branch === "selfcare" && (
        <>
          {/* Adventurer cup / spoon */}
          <rect x="4" y="5" width="7" height="7" fill="#B794F4" />
          <rect x="11" y="6" width="2" height="4" fill="#9F7AEA" />
          <rect x="5" y="12" width="5" height="2" fill="#805AD5" />
          <rect x="6" y="2" width="1" height="2" fill="#E9D8FD" />
          <rect x="9" y="3" width="1" height="1" fill="#E9D8FD" />
        </>
      )}
    </svg>
  );
}

export function ActionPixelIcon({
  kind,
  size = 20,
}: {
  kind: ActionKind;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {kind === "diaper" && (
        <>
          <rect x="2" y="3" width="12" height="7" fill="#4E6E5D" />
          <rect x="4" y="9" width="8" height="5" fill="#4E6E5D" />
          <rect x="3" y="4" width="10" height="5" fill="#E8F3EC" />
          <rect x="5" y="9" width="6" height="4" fill="#CFE3D7" />
          <rect x="3" y="5" width="2" height="2" fill="#37A169" />
          <rect x="11" y="5" width="2" height="2" fill="#37A169" />
        </>
      )}
      {kind === "feed" && (
        <>
          <rect x="7" y="1" width="2" height="3" fill="#D9822B" />
          <rect x="5" y="4" width="6" height="2" fill="#2B6CB0" />
          <rect x="4" y="6" width="8" height="9" fill="#4A6B82" />
          <rect x="5" y="6" width="6" height="8" fill="#F0F8FF" />
          <rect x="6" y="8" width="4" height="5" fill="#F6D58E" />
        </>
      )}
      {kind === "bath" && (
        <>
          {/* Little yellow bath duck */}
          <rect x="5" y="4" width="4" height="4" fill="#F6E05E" />
          <rect x="9" y="6" width="2" height="1" fill="#ED8936" />
          <rect x="4" y="8" width="8" height="4" fill="#ECC94B" />
          <rect x="7" y="5" width="1" height="1" fill="#1A202C" />
          <rect x="2" y="12" width="12" height="2" fill="#63B3ED" />
        </>
      )}
      {kind === "medicine" && (
        <>
          {/* Potion bottle */}
          <rect x="6" y="2" width="4" height="2" fill="#C49A6C" />
          <rect x="7" y="4" width="2" height="2" fill="#CBD5E0" />
          <rect x="4" y="6" width="8" height="7" fill="#FC8181" />
          <rect x="7" y="8" width="2" height="3" fill="#FFF5F5" />
          <rect x="6" y="9" width="4" height="1" fill="#FFF5F5" />
        </>
      )}
    </svg>
  );
}

const TIER_COLORS: Record<
  BadgeTier | "none" | "mystery" | "standalone",
  { outer: string; inner: string; gem: string }
> = {
  none: { outer: "#3C4B42", inner: "#232E28", gem: "#566B5E" },
  mystery: { outer: "#3C4B42", inner: "#1B241F", gem: "#7B9384" },
  bronze: { outer: "#B7794B", inner: "#5C371E", gem: "#F2B279" },
  silver: { outer: "#A0B2BD", inner: "#3B4A54", gem: "#E6F0F5" },
  gold: { outer: "#E5B842", inner: "#694D12", gem: "#FFF099" },
  legend: { outer: "#9F7AEA", inner: "#3B2366", gem: "#6FCF97" },
  standalone: { outer: "#56B881", inner: "#1F4732", gem: "#F6E05E" },
};

export function BadgePixelMedallion({
  tier,
  mystery = false,
  size = 34,
}: {
  tier: BadgeTier | "none" | "standalone";
  mystery?: boolean;
  size?: number;
}) {
  const palette = mystery ? TIER_COLORS.mystery : TIER_COLORS[tier];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="3" y="2" width="10" height="11" fill={palette.outer} />
      <rect x="2" y="4" width="12" height="7" fill={palette.outer} />
      <rect x="5" y="13" width="6" height="2" fill={palette.outer} />
      <rect x="4" y="4" width="8" height="8" fill={palette.inner} />
      {mystery ? (
        <>
          <rect x="6" y="5" width="4" height="1" fill={palette.gem} />
          <rect x="9" y="6" width="1" height="2" fill={palette.gem} />
          <rect x="7" y="8" width="2" height="1" fill={palette.gem} />
          <rect x="7" y="10" width="2" height="1" fill={palette.gem} />
        </>
      ) : (
        <>
          <rect x="7" y="5" width="2" height="6" fill={palette.gem} />
          <rect x="5" y="7" width="6" height="2" fill={palette.gem} />
        </>
      )}
    </svg>
  );
}

/* Consistent 1.75px stroke geometric UI icons (no emoji anywhere) */
export function UiIcon({
  name,
  size = 18,
}: {
  name:
    | "sheet"
    | "tree"
    | "saga"
    | "prologue"
    | "catchup"
    | "care"
    | "family"
    | "rewind"
    | "bell"
    | "sun"
    | "moon"
    | "auto"
    | "check"
    | "copy"
    | "plus"
    | "chevron-left"
    | "chevron-right"
    | "arrow-left"
    | "arrow-right"
    | "arrow-up"
    | "calendar"
    | "play"
    | "undo"
    | "trash"
    | "edit"
    | "close"
    | "clock"
    | "info"
    | "spark"
    | "shield"
    | "menu"
    | "image"
    | "video"
    | "file"
    | "sliders"
    | "layers";
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (name) {
    case "sheet":
      return (
        <svg {...common}>
          <rect x="3.5" y="2.5" width="13" height="15" rx="2.5" />
          <circle cx="10" cy="7.2" r="2" />
          <path d="M6.8 13.5c.8-1.6 2-2.3 3.2-2.3s2.4.7 3.2 2.3" />
        </svg>
      );
    case "tree":
      return (
        <svg {...common}>
          <circle cx="10" cy="4.5" r="2" />
          <circle cx="5" cy="14.5" r="2" />
          <circle cx="15" cy="14.5" r="2" />
          <path d="M10 6.5v3.5M10 10L5.8 12.8M10 10l4.2 2.8" />
        </svg>
      );
    case "saga":
      return (
        <svg {...common}>
          <path d="M5.5 3.5v13" />
          <circle cx="5.5" cy="6" r="1.6" />
          <circle cx="5.5" cy="12.5" r="1.6" />
          <path d="M9.5 6h6M9.5 12.5h6M9.5 9.2h4" />
        </svg>
      );
    case "prologue":
      return (
        <svg {...common}>
          <path d="M10 16.5V9.5" />
          <path d="M10 10c0-3.5 2.6-5.5 6-5.5 0 3.4-2.2 5.5-6 5.5Z" />
          <path d="M10 11.5c0-2.8-2.3-4.5-5.5-4.5 0 2.9 2 4.5 5.5 4.5Z" />
        </svg>
      );
    case "catchup":
      return (
        <svg {...common}>
          <rect x="3.5" y="4" width="13" height="12" rx="2.5" />
          <path d="M7.5 10l2 2 3.5-4" />
        </svg>
      );
    case "care":
      return (
        <svg {...common}>
          <path d="M10 16.2s-5.8-3.6-5.8-8A3.4 3.4 0 0 1 10 5.8a3.4 3.4 0 0 1 5.8 2.4c0 4.4-5.8 8-5.8 8Z" />
        </svg>
      );
    case "family":
      return (
        <svg {...common}>
          <circle cx="7.5" cy="7" r="2.3" />
          <circle cx="13.5" cy="8" r="1.8" />
          <path d="M3.5 15.5c.7-2.4 2.2-3.6 4-3.6s3.3 1.2 4 3.6" />
          <path d="M12.2 15.5c.5-1.7 1.5-2.6 2.9-2.6 1 0 1.8.5 2.4 1.6" />
        </svg>
      );
    case "rewind":
      return (
        <svg {...common}>
          <path d="M4.2 7.2H8V3.4" />
          <path d="M4.6 7A6.5 6.5 0 1 1 4 11.5" />
          <path d="M10 6.8v3.6l2.4 1.5" />
        </svg>
      );
    case "bell":
      return (
        <svg {...common}>
          <path d="M5.5 8.5a4.5 4.5 0 0 1 9 0c0 3.2 1.4 4.6 1.4 4.6H4.1s1.4-1.4 1.4-4.6Z" />
          <path d="M8.5 15.8a1.8 1.8 0 0 0 3 0" />
        </svg>
      );
    case "sun":
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="3.2" />
          <path d="M10 2.8v1.8M10 15.4v1.8M2.8 10h1.8M15.4 10h1.8M4.9 4.9l1.3 1.3M13.8 13.8l1.3 1.3M15.1 4.9l-1.3 1.3M6.2 13.8l-1.3 1.3" />
        </svg>
      );
    case "moon":
      return (
        <svg {...common}>
          <path d="M14.8 12.6A5.8 5.8 0 0 1 7.4 5.2a5.8 5.8 0 1 0 7.4 7.4Z" />
        </svg>
      );
    case "auto":
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="6.2" />
          <path d="M10 3.8v12.4" />
        </svg>
      );
    case "check":
      return (
        <svg {...common}>
          <path d="M4.5 10.5l3.5 3.5 7.5-7.5" />
        </svg>
      );
    case "copy":
      return (
        <svg {...common}>
          <rect x="7" y="7" width="9.5" height="9.5" rx="2" />
          <path d="M5 13H4.5A1.5 1.5 0 0 1 3 11.5v-7A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5V5" />
        </svg>
      );
    case "plus":
      return (
        <svg {...common}>
          <path d="M10 4.5v11M4.5 10h11" />
        </svg>
      );
    case "chevron-left":
      return (
        <svg {...common}>
          <path d="M12.5 5L7.5 10l5 5" />
        </svg>
      );
    case "chevron-right":
      return (
        <svg {...common}>
          <path d="M7.5 5l5 5-5 5" />
        </svg>
      );
    case "arrow-left":
      return (
        <svg {...common}>
          <path d="M15.5 10h-11M9 5.5L4.5 10 9 14.5" />
        </svg>
      );
    case "arrow-right":
      return (
        <svg {...common}>
          <path d="M4.5 10h11M11 5.5L15.5 10 11 14.5" />
        </svg>
      );
    case "arrow-up":
      return (
        <svg {...common}>
          <path d="M10 15.5v-11M5.5 9L10 4.5 14.5 9" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...common}>
          <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
          <path d="M6.5 2.8v3.2M13.5 2.8v3.2M3 8.5h14" />
        </svg>
      );
    case "play":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M4.2 2.8v10.4L13 8 4.2 2.8Z" />
        </svg>
      );
    case "undo":
      return (
        <svg {...common}>
          <path d="M5 8h7.2a3.8 3.8 0 1 1 0 7.6H9" />
          <path d="M8 5L5 8l3 3" />
        </svg>
      );
    case "trash":
      return (
        <svg {...common}>
          <path d="M4 6h12M7.5 6V4.2h5V6M6 6l.8 10.2h6.4L14 6" />
        </svg>
      );
    case "edit":
      return (
        <svg {...common}>
          <path d="M13.6 3.8l2.6 2.6-8.4 8.4-3.3.7.7-3.3 8.4-8.4Z" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
        </svg>
      );
    case "clock":
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="6.5" />
          <path d="M10 6.2V10l2.6 1.8" />
        </svg>
      );
    case "info":
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="6.5" />
          <path d="M10 9.2v4.2M10 6.7h.01" />
        </svg>
      );
    case "spark":
      return (
        <svg {...common}>
          <path d="M10 3l1.7 5.3L17 10l-5.3 1.7L10 17l-1.7-5.3L3 10l5.3-1.7L10 3Z" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M10 2.8l6 2.3v4.7c0 3.9-2.5 6.3-6 7.6-3.5-1.3-6-3.7-6-7.6V5.1l6-2.3Z" />
        </svg>
      );
    case "menu":
      return (
        <svg {...common}>
          <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />
        </svg>
      );
    case "image":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="14" height="12" rx="2" />
          <circle cx="7.5" cy="8" r="1.2" />
          <path d="M4.5 14.5l3.8-3.8 2.7 2.5 2-2 2.5 3.3" />
        </svg>
      );
    case "video":
      return (
        <svg {...common}>
          <rect x="2.8" y="4.5" width="10.2" height="11" rx="2" />
          <path d="M13 8.5l4.2-2.5v8L13 11.5" />
        </svg>
      );
    case "file":
      return (
        <svg {...common}>
          <path d="M5.5 2.8h6.2l3.3 3.3v11.1a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 4 17.2V4.3a1.5 1.5 0 0 1 1.5-1.5Z" />
          <path d="M11.5 2.8v3.5H15M7 10.5h6M7 13.5h4" />
        </svg>
      );
    case "sliders":
      return (
        <svg {...common}>
          <path d="M4 6h12M4 10h12M4 14h12" />
          <circle cx="7" cy="6" r="1.5" fill="currentColor" />
          <circle cx="13" cy="10" r="1.5" fill="currentColor" />
          <circle cx="9" cy="14" r="1.5" fill="currentColor" />
        </svg>
      );
    case "layers":
      return (
        <svg {...common}>
          <path d="M10 3.5l6.5 3.5L10 10.5 3.5 7 10 3.5Z" />
          <path d="M3.5 10.5L10 14l6.5-3.5" />
          <path d="M3.5 13.5L10 17l6.5-3.5" />
        </svg>
      );
  }
}
