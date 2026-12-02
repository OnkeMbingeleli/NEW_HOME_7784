import { MOVEMENT, type MovementStatus } from "@/lib/movement";

export function MovementPulse({
  status,
  small = false,
}: {
  status: MovementStatus;
  small?: boolean;
}) {
  return (
    <span
      className={`movement-pulse movement-${status} ${small ? "movement-pulse-small" : ""}`}
      aria-hidden="true"
    >
      <span />
    </span>
  );
}

export function MovementLegend() {
  return (
    <div className="movement-legend">
      {(Object.keys(MOVEMENT) as MovementStatus[]).map((status) => (
        <span key={status} title={MOVEMENT[status].description}>
          <i className={`movement-dot movement-${status}`} />
          {MOVEMENT[status].label}
        </span>
      ))}
    </div>
  );
}

export function JourneyIllustration() {
  return (
    <div className="journey-illustration" aria-hidden="true">
      <div className="journey-grid" />
      <svg viewBox="0 0 560 200" fill="none">
        <path
          className="journey-road-quiet"
          d="M-10 150H90Q120 150 140 130L200 70Q220 50 250 50H570"
        />
        <path
          className="journey-road-quiet"
          d="M40 210V166Q40 137 70 137H210Q240 137 260 117L303 74Q325 52 325 22V-10"
        />
        <path className="journey-road-quiet" d="M375 210V145Q375 120 400 120H570" />
        <path
          className="journey-road-base"
          d="M-10 105H125Q154 105 174 125L194 145Q214 165 244 165H305Q335 165 355 145L410 90Q430 70 460 70H570"
        />
        <path
          className="journey-road"
          d="M44 105H125Q154 105 174 125L194 145Q214 165 244 165H305Q335 165 355 145L410 90Q430 70 460 70H515"
        />
        <circle cx="78" cy="105" r="18" className="journey-node-halo" />
        <circle cx="78" cy="105" r="6" className="journey-node" />
        <circle cx="275" cy="165" r="18" className="journey-node-halo" />
        <circle cx="275" cy="165" r="6" className="journey-node" />
        <circle cx="478" cy="70" r="18" className="journey-node-halo" />
        <circle cx="478" cy="70" r="6" className="journey-node" />
      </svg>
      <span className="journey-label journey-label-one">
        <span>01</span> Every rank
      </span>
      <span className="journey-label journey-label-two">
        <span>02</span> Every route
      </span>
      <span className="journey-label journey-label-three">
        <span>03</span> One community
      </span>
      <span className="journey-caption">A connected network. A fairer journey.</span>
    </div>
  );
}
