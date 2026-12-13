import type { OnInit } from '@angular/core';
import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import type { ConnectionPositionPair } from '@angular/cdk/overlay';
import { OverlayModule } from '@angular/cdk/overlay';
import { TranslocoPipe } from '@jsverse/transloco';

let nextId = 0;

@Component({
  selector: 'app-info-tooltip',
  imports: [OverlayModule, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './info-tooltip.component.html',
  styleUrl: './info-tooltip.component.scss',
})
export class InfoTooltipComponent implements OnInit {
  textKey = input.required<string>();
  position = input<'top' | 'bottom' | 'left' | 'right'>('top');
  width = input<number>(200);
  iconSize = input<number>(16);

  private isHovered = false;
  private isFocused = false;

  tooltipId = `info-tooltip-${nextId++}`;
  positions: ConnectionPositionPair[] = [];

  get visible(): boolean {
    return this.isHovered || this.isFocused;
  }

  ngOnInit(): void {
    this.positions = tooltipPositions(this.position());
  }

  onButtonEnter(): void {
    this.isHovered = true;
  }
  onButtonLeave(): void {
    this.isHovered = false;
  }
  onTooltipEnter(): void {
    this.isHovered = true;
  }
  onTooltipLeave(): void {
    this.isHovered = false;
  }
  onFocus(): void {
    this.isFocused = true;
  }
  onBlur(): void {
    this.isFocused = false;
  }
  onEscape(): void {
    this.isHovered = false;
    this.isFocused = false;
  }
}

type Side = 'top' | 'bottom' | 'left' | 'right';

const GAP = 8;

/** The tooltip on one side of the button, centered on it or aligned with one of its edges. */
function placement(
  side: Side,
  align: 'center' | 'start' | 'end' = 'center',
): ConnectionPositionPair {
  switch (side) {
    case 'top':
      return { originX: align, originY: 'top', overlayX: align, overlayY: 'bottom', offsetY: -GAP };
    case 'bottom':
      return { originX: align, originY: 'bottom', overlayX: align, overlayY: 'top', offsetY: GAP };
    case 'left':
      return {
        originX: 'start',
        originY: 'center',
        overlayX: 'end',
        overlayY: 'center',
        offsetX: -GAP,
      };
    case 'right':
      return {
        originX: 'end',
        originY: 'center',
        overlayX: 'start',
        overlayY: 'center',
        offsetX: GAP,
      };
  }
}

/**
 * The chosen place first, then the places tried when it does not fit on the screen: the
 * opposite side, then the tooltip aligned with an edge of the button so it opens away from the
 * edge of the screen.
 */
export function tooltipPositions(side: Side): ConnectionPositionPair[] {
  if (side === 'left' || side === 'right') {
    const other = side === 'left' ? 'right' : 'left';
    return [placement(side), placement(other), ...tooltipPositions('top')];
  }
  const other = side === 'top' ? 'bottom' : 'top';
  return [
    placement(side),
    placement(other),
    placement(side, 'start'),
    placement(side, 'end'),
    placement(other, 'start'),
    placement(other, 'end'),
  ];
}
