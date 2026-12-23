type ChildFigureProps = {
  size: number;
  color: string;
  className?: string;
  skirt?: boolean;
};

// A simple child silhouette: round head, body, arms and legs. Drawn on a 20x28 grid.
export const ChildFigure = ({ size, color, className, skirt = false }: ChildFigureProps) => (
  <svg
    width={size}
    height={(size * 28) / 20}
    viewBox="0 0 20 28"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <g fill={color}>
      <circle cx="10" cy="5" r="4.5" />
      <rect x="5.5" y="10" width="9" height="10" rx="3" />
      <rect x="1.5" y="10.5" width="3" height="8" rx="1.5" />
      <rect x="15.5" y="10.5" width="3" height="8" rx="1.5" />
      {skirt && <path d="M6.5 13h7l3.6 9.2a.8.8 0 0 1-.75 1.1H3.65a.8.8 0 0 1-.75-1.1z" />}
      <rect x="6.5" y="17" width="3" height="10.5" rx="1.5" />
      <rect x="10.5" y="17" width="3" height="10.5" rx="1.5" />
    </g>
  </svg>
);
