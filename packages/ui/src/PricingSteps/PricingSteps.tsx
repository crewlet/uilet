import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { PricingCard } from '../PricingCard/index.js';
import { VisuallyHidden } from '../VisuallyHidden/index.js';

/** One line of what a step includes. */
export interface PricingStepFeature {
  id: string;
  label: ReactNode;
  /** Not available yet: drawn quietly and followed by `labels.coming`. */
  coming?: boolean;
}

/** One plan on the row of steps. */
export interface PricingStep {
  id: string;
  title: ReactNode;
  /** The amount, as the caller draws it (for example with `PricingCard.Amount` and `PricingCard.Cadence`). */
  price: ReactNode;
  /** A short line under the price. */
  note?: ReactNode;
  features: PricingStepFeature[];
  /** The plan in use now: marked with `labels.current` and `aria-current`. */
  current?: boolean;
  /** The one action this step offers, such as a button or a link. */
  action?: ReactNode;
}

export interface PricingStepsLabels {
  /** The marker on the current step. */
  current: ReactNode;
  /** Read before the wanted feature by a screen reader. */
  wanted: string;
  /** Shown after a feature that is not available yet. */
  coming: ReactNode;
}

export const PRICING_STEPS_LABELS: PricingStepsLabels = {
  current: 'Current plan',
  wanted: 'Asked for:',
  coming: 'Coming soon',
};

export interface PricingStepsProps extends Omit<HTMLAttributes<HTMLOListElement>, 'children'> {
  steps: PricingStep[];
  /** Highlights the feature with this id in every step that lists it. */
  wantedFeatureId?: string;
  /** The heading level of each step's title. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  labels?: Partial<PricingStepsLabels>;
}

/**
 * A row of plan cards that rise from left to right, one step per plan. The
 * current step carries a marker and `aria-current`, a wanted feature is
 * highlighted and announced wherever it appears, and each step holds at most
 * one action. On a phone the steps stack without rising. Every word is the
 * caller's.
 */
export function PricingSteps({
  steps,
  wantedFeatureId,
  headingLevel = 3,
  labels: labelsProp,
  className = '',
  style,
  ...rest
}: PricingStepsProps) {
  const labels = { ...PRICING_STEPS_LABELS, ...labelsProp };
  const Heading = `h${headingLevel}` as const;
  const last = steps.length - 1;
  return (
    <ol
      {...rest}
      className={`crewlet-pricing-steps ${className}`.trim()}
      style={{ ...style, '--crewlet-pricing-steps-count': steps.length } as CSSProperties}
    >
      {steps.map((step, index) => (
        <li
          key={step.id}
          className="crewlet-pricing-steps__step"
          aria-current={step.current ? 'true' : undefined}
          style={{ '--crewlet-pricing-steps-drop': last - index } as CSSProperties}
        >
          <PricingCard interactive={false} selected={step.current === true} className="crewlet-pricing-steps__card">
            <PricingCard.Header>
              <Heading className="crewlet-pricing-steps__title">
                <PricingCard.Name>{step.title}</PricingCard.Name>
              </Heading>
              {step.current ? <PricingCard.Tag variant="top">{labels.current}</PricingCard.Tag> : null}
            </PricingCard.Header>
            <div className="crewlet-pricing-steps__price">
              <PricingCard.Price>{step.price}</PricingCard.Price>
              {step.note ? <p className="crewlet-pricing-steps__note">{step.note}</p> : null}
            </div>
            <PricingCard.Body>
              <ul className="crewlet-pricing-steps__features">
                {step.features.map((feature) => {
                  const wanted = wantedFeatureId !== undefined && feature.id === wantedFeatureId;
                  const classes = [
                    'crewlet-pricing-steps__feature',
                    wanted ? 'is-wanted' : '',
                    feature.coming ? 'is-coming' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <li key={feature.id} className={classes}>
                      {wanted ? <VisuallyHidden>{`${labels.wanted} `}</VisuallyHidden> : null}
                      <span className="crewlet-pricing-steps__feature-label">{feature.label}</span>
                      {feature.coming ? <span className="crewlet-pricing-steps__coming">{labels.coming}</span> : null}
                    </li>
                  );
                })}
              </ul>
            </PricingCard.Body>
            {step.action ? <PricingCard.Footer>{step.action}</PricingCard.Footer> : null}
          </PricingCard>
        </li>
      ))}
    </ol>
  );
}
