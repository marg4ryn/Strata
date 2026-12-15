import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { UI_VARIANTS } from '@app/core/ui-variants';

import { MetricScaleComponent } from './metric-scale.component';

describe('MetricScaleComponent', () => {
  let fixture: ComponentFixture<MetricScaleComponent>;

  function render(inputs: Record<string, unknown>): HTMLElement {
    fixture = TestBed.createComponent(MetricScaleComponent);
    fixture.componentRef.setInput('label', 'Knowledge loss');
    fixture.componentRef.setInput('valueText', '40%');
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  function meter(): HTMLElement {
    return fixture.nativeElement.querySelector('[role="meter"]');
  }

  it('is a meter that reads its value out', () => {
    render({ position: 0.4 });

    expect(meter().getAttribute('aria-label')).toBe('Knowledge loss');
    expect(meter().getAttribute('aria-valuetext')).toBe('40%');
    expect(meter().getAttribute('aria-valuenow')).toBe('40');
  });

  it('places the marker at the value', () => {
    const scale = render({ position: 0.25 });

    expect(scale.querySelector<HTMLElement>('.metric-scale__marker')!.style.left).toBe('25%');
  });

  it('keeps values beyond the scale at its ends', () => {
    render({ position: 1.7 });
    expect(meter().getAttribute('aria-valuenow')).toBe('100');

    render({ position: -0.2 });
    expect(meter().getAttribute('aria-valuenow')).toBe('0');
  });

  it('marks the reference, named on hover', () => {
    const scale = render({ position: 0.8, reference: 0.5, referenceLabel: 'Repository average' });
    const reference = scale.querySelector<HTMLElement>('.metric-scale__reference')!;

    expect(reference.style.left).toBe('50%');
    expect(reference.title).toBe('Repository average');
  });

  it('marks no reference without one', () => {
    const scale = render({ position: 0.8 });

    expect(scale.querySelector('.metric-scale__reference')).toBeNull();
  });

  it('splits the track into bands from safe to risky only for a risk', () => {
    const scale = render({ position: 0.5, variant: 'a' });
    const track = () => scale.querySelector('.metric-scale__track')!;
    const bands = () =>
      Array.from(track().querySelectorAll('.metric-scale__segment'), (band) =>
        band.className.replace('metric-scale__segment ', ''),
      );
    expect(track().classList).not.toContain('metric-scale__track--risk');
    expect(bands()).toEqual([]);

    fixture.componentRef.setInput('tone', 'risk');
    fixture.detectChanges();
    expect(track().classList).toContain('metric-scale__track--risk');
    expect(bands()).toEqual([
      'metric-scale__segment--low',
      'metric-scale__segment--mid',
      'metric-scale__segment--high',
    ]);
  });

  it('draws a risk as one gradient instead of bands in variants B and C', () => {
    const scale = render({ position: 0.5, tone: 'risk', variant: 'b' });
    const track = () => scale.querySelector('.metric-scale__track')!;
    expect(track().classList).toContain('metric-scale__track--risk-edges');
    expect(track().classList).not.toContain('metric-scale__track--risk');
    expect(track().querySelector('.metric-scale__segment')).toBeNull();

    fixture.componentRef.setInput('variant', 'c');
    fixture.detectChanges();
    expect(track().classList).toContain('metric-scale__track--risk-gradient-gray');
    expect(track().classList).not.toContain('metric-scale__track--risk-edges');
    expect(track().querySelector('.metric-scale__segment')).toBeNull();
  });

  it('colors the track in the blue of the code age for an age', () => {
    const scale = render({ position: 0.5 });
    fixture.componentRef.setInput('tone', 'age');
    fixture.detectChanges();

    const track = scale.querySelector('.metric-scale__track')!;
    expect(track.classList).toContain('metric-scale__track--age');
    expect(track.querySelector('.metric-scale__segment')).toBeNull();
  });

  it('names its ends, when they are given', () => {
    let scale = render({ position: 0.5 });
    expect(scale.querySelector('.metric-scale__labels')).toBeNull();

    scale = render({ position: 0.5, startLabel: 'Low', endLabel: 'High' });
    const labels = scale.querySelectorAll('.metric-scale__labels span');
    expect(Array.from(labels, (label) => label.textContent)).toEqual(['Low', 'High']);
  });

  it('shows the variant set for the study, unless given another', () => {
    const scale = render({ position: 0.5 });
    expect(scale.classList).toContain(`metric-scale--variant-${UI_VARIANTS.metricScale}`);

    const other = (['a', 'b', 'c'] as const).find(
      (variant) => variant !== UI_VARIANTS.metricScale,
    )!;
    fixture.componentRef.setInput('variant', other);
    fixture.detectChanges();
    expect(scale.classList).toContain(`metric-scale--variant-${other}`);
    expect(scale.classList).not.toContain(`metric-scale--variant-${UI_VARIANTS.metricScale}`);
  });
});
