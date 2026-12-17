import type {
  CabinetModule,
  ModuleTemplate,
  ProjectCategory,
  RoomDoor,
  RoomShape,
} from '../types/furniture';

export function KesimProLogo({
  className = 'h-7 w-7',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="12"
        fill="#141312"
        stroke="#D4A359"
        strokeWidth="2.5"
      />
      <path
        d="M11 17 V11 H17 M47 11 H53 V17 M11 47 V53 H17 M47 53 H53 V47"
        stroke="#D4A359"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <polygon points="32,14 50,24 32,34 14,24" fill="#D4A359" />
      <polygon points="14,24 32,34 32,51 14,41" fill="#A67836" />
      <polygon
        points="32,34 50,24 50,41 32,51"
        fill="#23201C"
        stroke="#D4A359"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <line
        x1="41"
        y1="29"
        x2="41"
        y2="46"
        stroke="#F3F1EC"
        strokeWidth="1.3"
        strokeOpacity="0.85"
      />
      <line
        x1="32"
        y1="42"
        x2="41"
        y2="37"
        stroke="#F3F1EC"
        strokeWidth="1.1"
        strokeOpacity="0.65"
      />
      <line
        x1="36.5"
        y1="34.5"
        x2="36.5"
        y2="37.5"
        stroke="#D4A359"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line
        x1="45.5"
        y1="30"
        x2="45.5"
        y2="35"
        stroke="#D4A359"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CategoryBlueprintSvg({
  category,
  className = 'w-9 h-9',
}: {
  category: ProjectCategory;
  className?: string;
}) {
  if (category === 'mutfak') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        className={className}
      >
        {/* Tall boy cabinet */}
        <rect x="4" y="6" width="11" height="36" />
        <line x1="4" y1="22" x2="15" y2="22" />
        <line x1="12" y1="15" x2="12" y2="19" />
        <line x1="12" y1="26" x2="12" y2="30" />
        {/* Upper cabinets */}
        <rect x="17" y="6" width="13" height="12" />
        <rect x="30" y="6" width="14" height="12" />
        <line x1="37" y1="6" x2="37" y2="18" />
        {/* Countertop */}
        <line x1="15" y1="26" x2="45" y2="26" strokeWidth="1.8" />
        {/* Faucet */}
        <path d="M35 26 V22 Q35 19 38 19 Q40 19 40 22" />
        {/* Lower cabinets + drawers */}
        <rect x="17" y="27" width="13" height="15" />
        <line x1="17" y1="32" x2="30" y2="32" />
        <line x1="17" y1="37" x2="30" y2="37" />
        <rect x="30" y="27" width="14" height="15" />
        <line x1="37" y1="27" x2="37" y2="42" />
        <line x1="3" y1="42" x2="45" y2="42" />
      </svg>
    );
  }

  if (category === 'banyo') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        className={className}
      >
        {/* Mirror cabinet */}
        <rect x="16" y="7" width="24" height="14" />
        <line x1="28" y1="7" x2="28" y2="21" />
        <line x1="20" y1="11" x2="24" y2="17" strokeOpacity="0.45" />
        {/* Tall side cabinet */}
        <rect x="5" y="10" width="9" height="30" />
        <line x1="5" y1="25" x2="14" y2="25" />
        {/* Sink + vanity */}
        <path d="M26 27 V24 Q26 22 28 22" />
        <rect x="16" y="27" width="24" height="11" />
        <line x1="16" y1="32.5" x2="40" y2="32.5" />
        <line x1="25" y1="29.5" x2="31" y2="29.5" />
        <line x1="25" y1="35" x2="31" y2="35" />
      </svg>
    );
  }

  if (category === 'vestiyer') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        className={className}
      >
        {/* Tall coat cabinet */}
        <rect x="5" y="6" width="16" height="36" />
        <line x1="13" y1="6" x2="13" y2="42" />
        {/* Upper shelf */}
        <rect x="21" y="6" width="14" height="8" />
        {/* Coat hooks */}
        <line x1="25" y1="18" x2="25" y2="21" />
        <line x1="31" y1="18" x2="31" y2="21" />
        {/* Bench */}
        <rect x="21" y="31" width="14" height="11" />
        <line x1="21" y1="36.5" x2="35" y2="36.5" />
        {/* Shoe cabinet */}
        <rect x="35" y="6" width="8" height="36" />
        <line x1="35" y1="14" x2="43" y2="14" strokeDasharray="2 2" />
        <line x1="35" y1="22" x2="43" y2="22" strokeDasharray="2 2" />
        <line x1="35" y1="30" x2="43" y2="30" strokeDasharray="2 2" />
      </svg>
    );
  }

  if (category === 'tv_unitesi') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        className={className}
      >
        {/* Left & Right tall bookcases */}
        <rect x="4" y="8" width="8" height="33" />
        <line x1="4" y1="17" x2="12" y2="17" />
        <line x1="4" y1="26" x2="12" y2="26" />
        <rect x="36" y="8" width="8" height="33" />
        <line x1="36" y1="17" x2="44" y2="17" />
        <line x1="36" y1="26" x2="44" y2="26" />
        {/* Upper horizontal unit */}
        <rect x="14" y="8" width="20" height="6" />
        {/* TV Screen */}
        <rect x="15" y="17" width="18" height="11" strokeDasharray="2 1" />
        {/* Lower console */}
        <rect x="12" y="33" width="24" height="8" />
        <line x1="20" y1="33" x2="20" y2="41" />
        <line x1="28" y1="33" x2="28" y2="41" />
      </svg>
    );
  }

  // gardirop
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      className={className}
    >
      <rect x="5" y="6" width="38" height="36" />
      <line x1="18" y1="6" x2="18" y2="42" />
      <line x1="31" y1="6" x2="31" y2="42" />
      {/* Hanger bar in left */}
      <line x1="7" y1="12" x2="16" y2="12" />
      <path d="M11.5 12 V15 L9 18 M11.5 15 L14 18" />
      {/* Shelves in middle */}
      <line x1="18" y1="14" x2="31" y2="14" />
      <line x1="18" y1="22" x2="31" y2="22" />
      <line x1="18" y1="30" x2="31" y2="30" />
      {/* Drawers in right */}
      <line x1="31" y1="28" x2="43" y2="28" />
      <line x1="31" y1="35" x2="43" y2="35" />
    </svg>
  );
}

export function DoorBlueprintSvg({
  swing = 'in_left',
  className = 'w-6 h-6',
}: {
  swing?: RoomDoor['swing'];
  className?: string;
}) {
  const isRight = swing.endsWith('_right');
  const isOut = swing.startsWith('out_');
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
    >
      <rect x="5" y="2.5" width="14" height="19" rx="0.5" />
      <rect x="7" y="4.5" width="10" height="6.5" strokeWidth="1" opacity="0.55" />
      <rect x="7" y="13" width="10" height="6.5" strokeWidth="1" opacity="0.55" />
      <circle cx={isRight ? 7.5 : 16.5} cy="12" r="0.9" fill="currentColor" />
      {isOut && <path d="M9 2.5 L12 0.8 L15 2.5" strokeWidth="1.1" />}
    </svg>
  );
}

export function RoomShapeSvg({
  shape,
  className = 'w-5 h-5',
}: {
  shape: RoomShape;
  className?: string;
}) {
  if (shape === 'O') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        className={className}
      >
        <rect x="3.5" y="3.5" width="17" height="17" rx="0.5" />
        <rect x="4" y="4" width="16" height="3.2" strokeWidth="1.1" opacity="0.6" />
        <rect x="16.8" y="4" width="3.2" height="16" strokeWidth="1.1" opacity="0.6" />
        <rect x="9" y="10.5" width="6" height="3.5" strokeWidth="1.2" opacity="0.75" />
      </svg>
    );
  }
  if (shape === 'L') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={className}
      >
        <path d="M4 5 H19 V20" />
        <rect x="4" y="5" width="11" height="4" strokeWidth="1.2" opacity="0.6" />
        <rect x="15" y="5" width="4" height="14" strokeWidth="1.2" opacity="0.6" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
    >
      <path d="M3 8 H21" />
      <rect x="4" y="8" width="16" height="5" strokeWidth="1.2" opacity="0.6" />
    </svg>
  );
}

export function ModuleBlueprintSvg({
  item,
  className = 'w-8 h-8',
}: {
  item: Pick<
    ModuleTemplate | CabinetModule,
    | 'zone'
    | 'doorCount'
    | 'drawerCount'
    | 'shelfCount'
    | 'doorStyle'
    | 'verticalDividers'
    | 'isSink'
    | 'isAppliance'
    | 'isCurvedEnd'
    | 'isCorner'
    | 'hasCooktop'
    | 'standaloneAppliance'
  >;
  className?: string;
}) {
  if (item.standaloneAppliance === 'hood') {
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        className={className}
      >
        <rect x="14" y="4" width="8" height="12" />
        <path d="M14 16 L6 28 H30 L22 16 Z" />
        <line x1="8" y1="25" x2="28" y2="25" strokeOpacity="0.5" />
      </svg>
    );
  }

  if (item.standaloneAppliance === 'fridge') {
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        className={className}
      >
        <rect x="8" y="3" width="20" height="30" rx="1" />
        <line x1="18" y1="3" x2="18" y2="22" />
        <line x1="8" y1="22" x2="28" y2="22" />
        <line x1="16" y1="10" x2="16" y2="16" />
        <line x1="20" y1="10" x2="20" y2="16" />
        <line x1="14" y1="25" x2="22" y2="25" />
      </svg>
    );
  }

  if (item.standaloneAppliance === 'dishwasher') {
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        className={className}
      >
        <rect x="6" y="6" width="24" height="26" />
        <line x1="6" y1="11" x2="30" y2="11" />
        <rect x="14" y="7.5" width="8" height="2" />
        <circle cx="10" cy="8.5" r="0.8" fill="currentColor" />
        <line x1="13" y1="14" x2="23" y2="14" />
      </svg>
    );
  }

  if (item.isCurvedEnd) {
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        className={className}
      >
        {/* Top quarter-circle plan + elevation hint */}
        <path d="M8 6 H20 Q28 6 28 16 V30 H8 Z" />
        <line x1="8" y1="15" x2="28" y2="15" strokeDasharray="2 2" />
        <line x1="8" y1="23" x2="28" y2="23" strokeDasharray="2 2" />
        <line x1="10" y1="30" x2="10" y2="33" />
        <line x1="25" y1="30" x2="25" y2="33" />
      </svg>
    );
  }

  const isTall = item.zone === 'tall';
  const topY = isTall ? 3 : item.zone === 'wall' ? 7 : 8;
  const botY = isTall ? 30 : item.zone === 'wall' ? 29 : 30;
  const h = botY - topY;
  const leftX = 6;
  const rightX = 30;
  const w = rightX - leftX;
  const doorStyle = item.doorStyle ?? 'standard';
  const dividers = item.verticalDividers ?? 0;

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      className={className}
    >
      {/* Cooktop or Sink indicator above box */}
      {item.hasCooktop && (
        <>
          <line x1="7" y1={topY - 2} x2="29" y2={topY - 2} strokeWidth="1.6" />
          <circle cx="12" cy={topY - 4} r="1.2" />
          <circle cx="24" cy={topY - 4} r="1.2" />
        </>
      )}
      {item.isSink && (
        <path d={`M18 ${topY} V${topY - 4} Q18 ${topY - 6} 21 ${topY - 6}`} />
      )}

      {/* Main carcass box */}
      <rect x={leftX} y={topY} width={w} height={h} />

      {/* Plinth legs */}
      {item.zone !== 'wall' && (
        <>
          <line x1="8" y1={botY} x2="8" y2={botY + 3} />
          <line x1="28" y1={botY} x2="28" y2={botY + 3} />
        </>
      )}

      {/* Vertical dividers */}
      {dividers > 0 &&
        Array.from({ length: dividers }).map((_, i) => {
          const dx = leftX + ((i + 1) * w) / (dividers + 1);
          return (
            <line
              key={`div_${i}`}
              x1={dx}
              y1={topY}
              x2={dx}
              y2={botY}
              strokeOpacity="0.65"
            />
          );
        })}

      {/* Shelves (dashed CAD lines) */}
      {item.shelfCount > 0 &&
        Array.from({ length: Math.min(4, item.shelfCount) }).map((_, i) => {
          const sy = topY + ((i + 1) * h) / (Math.min(4, item.shelfCount) + 1);
          return (
            <line
              key={`sh_${i}`}
              x1={leftX + 1}
              y1={sy}
              x2={rightX - 1}
              y2={sy}
              strokeDasharray="2 2"
              strokeOpacity="0.45"
            />
          );
        })}

      {/* Built-in oven window */}
      {item.isAppliance && (
        <rect x={leftX + 3} y={topY + h * 0.36} width={w - 6} height={h * 0.28} />
      )}

      {/* Blind corner shading */}
      {item.isCorner && (
        <rect
          x={rightX - 9}
          y={topY + 1}
          width="8"
          height={h - 2}
          fill="currentColor"
          fillOpacity="0.16"
          stroke="none"
        />
      )}

      {/* Drawers */}
      {item.drawerCount > 0 &&
        Array.from({ length: Math.min(4, item.drawerCount) }).map((_, i) => {
          const count = Math.min(4, item.drawerCount);
          const areaH = item.doorCount > 0 ? h * 0.42 : h;
          const areaStart = item.doorCount > 0 ? botY - areaH : topY;
          const dy = areaStart + (i * areaH) / count;
          const dh = areaH / count;
          return (
            <g key={`dr_${i}`}>
              {i > 0 && <line x1={leftX} y1={dy} x2={rightX} y2={dy} />}
              <line
                x1={leftX + w * 0.35}
                y1={dy + dh / 2}
                x2={leftX + w * 0.65}
                y2={dy + dh / 2}
              />
            </g>
          );
        })}

      {/* Doors & CAD swing lines */}
      {doorStyle !== 'open' && item.doorCount > 0 && !item.isAppliance && (
        <>
          {doorStyle === 'lift_up' ? (
            Array.from({ length: Math.min(2, item.doorCount) }).map((_, i) => {
              const count = Math.min(2, item.doorCount);
              const fh = h / count;
              const fy = topY + i * fh;
              return (
                <g key={`lu_${i}`}>
                  {i > 0 && <line x1={leftX} y1={fy} x2={rightX} y2={fy} />}
                  <path
                    d={`M${leftX} ${fy + fh} L${leftX + w / 2} ${fy} L${rightX} ${fy + fh}`}
                    strokeDasharray="2 1.5"
                    strokeOpacity="0.55"
                  />
                </g>
              );
            })
          ) : (
            <>
              {item.doorCount >= 2 && (
                <line x1={leftX + w / 2} y1={topY} x2={leftX + w / 2} y2={botY} />
              )}
              {item.doorCount === 1 && (
                <path
                  d={
                    doorStyle === 'right'
                      ? `M${rightX} ${topY} L${leftX} ${topY + h / 2} L${rightX} ${botY}`
                      : `M${leftX} ${topY} L${rightX} ${topY + h / 2} L${leftX} ${botY}`
                  }
                  strokeDasharray="2 1.5"
                  strokeOpacity="0.55"
                />
              )}
            </>
          )}
        </>
      )}
    </svg>
  );
}
