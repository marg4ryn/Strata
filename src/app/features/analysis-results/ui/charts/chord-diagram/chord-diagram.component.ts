import {
  Component,
  ChangeDetectionStrategy,
  input,
  model,
  viewChild,
  afterNextRender,
  effect,
} from '@angular/core';
import type { ElementRef, OnDestroy } from '@angular/core';
import * as d3 from 'd3';

import type { AuthorCoupling } from '../../../models/author-coupling.model';
import { FALLBACK_DEVELOPER_COLOR } from '../../../utils/developer-colors/developer-colors.utils';

type ChordGroupWithAngle = d3.ChordGroup & { angle: number };

type SvgGroup = d3.Selection<SVGGElement, unknown, null, undefined>;

/** What is drawn now, so the diagram is redrawn only when its data, colors or size change. */
interface DrawnDiagram {
  svg: SvgGroup;
  data: AuthorCoupling[];
  colors: ReadonlyMap<string, number>;
  width: number;
  height: number;
  authors: string[];
  chords: d3.Chords;
}

const DIAGRAM_SIZE = 0.25;

const ARC_TRANSPARENCY_NORMAL = 1.0;
const ARC_TRANSPARENCY_DISABLED = 0.1;
const ARC_THICKNESS = 0.85;

const LABEL_TRANSPARENCY_NORMAL = 1.0;
const LABEL_TRANSPARENCY_DISABLED = 0.1;
const LABEL_DISTANCE = 15;

const RIBBON_TRANSPARENCY_NORMAL = 0.7;
const RIBBON_TRANSPARENCY_HIGHLIGHT = 1.0;
const RIBBON_TRANSPARENCY_DISABLED = 0.1;

@Component({
  selector: 'app-chord-diagram',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './chord-diagram.component.scss',
  templateUrl: './chord-diagram.component.html',
})
export class ChordDiagramComponent implements OnDestroy {
  data = input<AuthorCoupling[] | null>(null);
  /** The color (0xRRGGBB) of each developer; a developer without one is drawn in the fallback. */
  colors = input<ReadonlyMap<string, number>>(new Map());
  hoveredAuthor = model<string | null>(null);
  selectedAuthor = model<string | null>(null);

  private readonly containerRef = viewChild.required<ElementRef<HTMLDivElement>>('container');

  private readonly resizeObserver = new ResizeObserver(() => this.scheduleDraw());
  private drawFrame: number | null = null;
  private drawn: DrawnDiagram | null = null;
  private hoveredRibbon: d3.Chord | null = null;

  constructor() {
    effect(() => {
      this.data();
      this.colors();
      this.scheduleDraw();
    });

    // Hovered and selected authors also come from outside, e.g. from the parent's tables.
    effect(() => this.applyHighlight());

    afterNextRender(() => this.resizeObserver.observe(this.containerRef().nativeElement));
  }

  ngOnDestroy(): void {
    this.resizeObserver.disconnect();
    if (this.drawFrame !== null) {
      cancelAnimationFrame(this.drawFrame);
    }
  }

  // Drawing waits for a frame, so the container has its final size and several changes in one
  // frame draw once.
  private scheduleDraw(): void {
    if (this.drawFrame !== null) return;

    this.drawFrame = requestAnimationFrame(() => {
      this.drawFrame = null;
      this.draw();
    });
  }

  private draw(): void {
    const container = this.containerRef().nativeElement;
    const data = this.data() ?? [];
    const colors = this.colors();
    const width = container.clientWidth;
    const height = container.clientHeight;

    if (data.length === 0 || width === 0 || height === 0) {
      this.clear(container);
      return;
    }

    const drawn = this.drawn;
    if (
      drawn?.data === data &&
      drawn.colors === colors &&
      drawn.width === width &&
      drawn.height === height
    )
      return;

    this.clear(container);

    const minDimension = Math.min(width, height);
    const outerRadius = minDimension * DIAGRAM_SIZE;
    const innerRadius = outerRadius * ARC_THICKNESS;

    const { authors, matrix } = this.buildAdjacencyMatrix(data);
    const chords = this.computeChords(matrix, this.getArcGapSize(authors.length));
    const svg = this.createSvgRoot(container, width, height);
    this.drawn = { svg, data, colors, width, height, authors, chords };

    const arcGroups = this.renderArcGroups(svg, chords.groups);
    this.renderArcs(arcGroups, innerRadius, outerRadius, authors);
    this.renderLabels(arcGroups, outerRadius, minDimension, authors);
    this.renderRibbons(svg, chords, innerRadius, authors);

    this.applyHighlight();
  }

  private clear(container: HTMLDivElement): void {
    d3.select(container).selectAll('*').remove();
    this.drawn = null;
    this.hoveredRibbon = null;
  }

  private buildAdjacencyMatrix(authorData: AuthorCoupling[]): {
    authors: string[];
    matrix: number[][];
  } {
    const authors = authorData.map((d) => d.name);
    const authorsCount = authors.length;
    const matrix: number[][] = Array(authorsCount)
      .fill(0)
      .map(() => Array(authorsCount).fill(0));

    authorData.forEach((author, i) => {
      author.coupledAuthors.forEach((coupled) => {
        const j = authors.indexOf(coupled.name);
        if (j !== -1) {
          matrix[i][j] = coupled.sharedChanges;
        }
      });
    });

    return { authors, matrix };
  }

  /** The more authors, the smaller the gaps between their arcs. */
  private getArcGapSize(authorsCount: number): number {
    return 2 * Math.exp(-authorsCount / 4);
  }

  private computeChords(matrix: number[][], arcGapSize: number): d3.Chords {
    const chord = d3.chord().padAngle(arcGapSize).sortSubgroups(d3.descending);
    return chord(matrix);
  }

  private createSvgRoot(container: HTMLDivElement, width: number, height: number): SvgGroup {
    return d3
      .select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${width / 2}, ${height / 2})`);
  }

  private renderArcGroups(
    svg: SvgGroup,
    chordGroups: d3.ChordGroup[],
  ): d3.Selection<SVGGElement, ChordGroupWithAngle, SVGGElement, unknown> {
    return svg
      .append('g')
      .selectAll<SVGGElement, ChordGroupWithAngle>('g')
      .data(chordGroups as ChordGroupWithAngle[])
      .enter()
      .append('g');
  }

  private renderArcs(
    groups: d3.Selection<SVGGElement, ChordGroupWithAngle, SVGGElement, unknown>,
    innerRadius: number,
    outerRadius: number,
    authors: string[],
  ): void {
    const arc = d3.arc<ChordGroupWithAngle>().innerRadius(innerRadius).outerRadius(outerRadius);

    groups
      .append('path')
      .attr('class', 'arc')
      .style('fill', (d) => this.color(authors[d.index]).toString())
      .style('stroke', (d) => this.color(authors[d.index]).darker().toString())
      .attr('d', arc)
      .style('cursor', 'pointer')
      .on('mouseover', (_event, d) => this.hover(authors[d.index], null))
      .on('mouseout', () => this.hover(null, null))
      .on('click', (_event, d) => this.toggleSelectedAuthor(authors[d.index]))
      // The label beside an arc may be faded or hard to match with it, so the arc names its author.
      .append('title')
      .text((d) => authors[d.index]);
  }

  private renderRibbons(
    svg: SvgGroup,
    chords: d3.Chords,
    innerRadius: number,
    authors: string[],
  ): void {
    const ribbon = d3.ribbon<d3.Chord, d3.ChordSubgroup>().radius(innerRadius);

    svg
      .append('g')
      .attr('fill-opacity', RIBBON_TRANSPARENCY_NORMAL)
      .selectAll<SVGPathElement, d3.Chord>('path')
      .data(chords)
      .enter()
      .append('path')
      .attr('class', 'chord')
      .attr('d', ribbon)
      .style('fill', (d) => this.color(authors[d.source.index]).toString())
      .style('stroke', (d) => this.color(authors[d.source.index]).darker().toString())
      .style('opacity', RIBBON_TRANSPARENCY_NORMAL)
      .style('cursor', 'pointer')
      .on('mouseover', (_event, d) => this.hover(authors[d.source.index], d))
      .on('mouseout', () => this.hover(null, null))
      .on('click', (_event, d) => this.toggleSelectedAuthor(authors[d.source.index]))
      .append('title')
      .text((d) => `${authors[d.source.index]} → ${authors[d.target.index]}: ${d.source.value}`);
  }

  private renderLabels(
    groups: d3.Selection<SVGGElement, ChordGroupWithAngle, SVGGElement, unknown>,
    outerRadius: number,
    minDimension: number,
    authors: string[],
  ): void {
    const labelRadius = outerRadius + LABEL_DISTANCE;

    groups
      .append('text')
      .attr('class', 'label')
      .each((d) => {
        d.angle = (d.startAngle + d.endAngle) / 2;
      })
      .attr('dy', '.35em')
      .attr('text-anchor', (d) => {
        const degrees = (d.angle * 180) / Math.PI;
        return degrees > 0 && degrees < 180 ? 'start' : 'end';
      })
      .attr('transform', (d) => {
        const angle = (d.angle * 180) / Math.PI - 90;
        const rotate = angle > 90 ? angle + 180 : angle;
        const x = Math.cos(d.angle - Math.PI / 2) * labelRadius;
        const y = Math.sin(d.angle - Math.PI / 2) * labelRadius;
        return `translate(${x}, ${y}) rotate(${rotate})`;
      })
      .text((d) => authors[d.index])
      .style('font-size', `${Math.max(10, minDimension * 0.03)}px`)
      .style('fill', (d) => this.color(authors[d.index]).toString())
      .style('font-weight', 'bold')
      .style('pointer-events', 'none')
      .style('text-shadow', '0 0 4px rgba(0,0,0,0.8), 0 0 8px rgba(0,0,0,0.6)');
  }

  private hover(author: string | null, ribbon: d3.Chord | null): void {
    this.hoveredRibbon = ribbon;
    this.hoveredAuthor.set(author);
    // Moving between a ribbon and an arc of the same author does not change hoveredAuthor.
    this.applyHighlight();
  }

  /** The hovered author wins over the selected one. A hovered ribbon highlights only itself. */
  private applyHighlight(): void {
    const hovered = this.hoveredAuthor();
    const author = hovered ?? this.selectedAuthor();
    const drawn = this.drawn;
    if (!drawn) return;

    const index = author === null ? -1 : drawn.authors.indexOf(author);
    const ribbon = this.hoveredRibbon;

    if (index === -1) {
      this.setOpacities(
        drawn,
        () => true,
        () => RIBBON_TRANSPARENCY_NORMAL,
      );
    } else if (
      hovered &&
      ribbon &&
      (ribbon.source.index === index || ribbon.target.index === index)
    ) {
      this.highlightRibbon(drawn, ribbon);
    } else {
      this.highlightAuthor(drawn, index);
    }
  }

  private highlightAuthor(drawn: DrawnDiagram, index: number): void {
    const isOwn = (c: d3.Chord) => c.source.index === index || c.target.index === index;
    const connected = new Set<number>([index]);
    for (const c of drawn.chords.filter(isOwn)) {
      connected.add(c.source.index);
      connected.add(c.target.index);
    }

    this.setOpacities(
      drawn,
      (i) => connected.has(i),
      (c) => (isOwn(c) ? RIBBON_TRANSPARENCY_HIGHLIGHT : RIBBON_TRANSPARENCY_DISABLED),
    );
  }

  private highlightRibbon(drawn: DrawnDiagram, ribbon: d3.Chord): void {
    const { source, target } = ribbon;
    const isSameRibbon = (c: d3.Chord) =>
      (c.source.index === source.index && c.target.index === target.index) ||
      (c.source.index === target.index && c.target.index === source.index);

    this.setOpacities(
      drawn,
      (i) => i === source.index || i === target.index,
      (c) => (isSameRibbon(c) ? RIBBON_TRANSPARENCY_HIGHLIGHT : RIBBON_TRANSPARENCY_DISABLED),
    );
  }

  private setOpacities(
    drawn: DrawnDiagram,
    isAuthorActive: (index: number) => boolean,
    ribbonOpacity: (chord: d3.Chord) => number,
  ): void {
    drawn.svg
      .selectAll<SVGPathElement, ChordGroupWithAngle>('.arc')
      .style('opacity', (d) =>
        isAuthorActive(d.index) ? ARC_TRANSPARENCY_NORMAL : ARC_TRANSPARENCY_DISABLED,
      );

    drawn.svg
      .selectAll<SVGTextElement, ChordGroupWithAngle>('.label')
      .style('opacity', (d) =>
        isAuthorActive(d.index) ? LABEL_TRANSPARENCY_NORMAL : LABEL_TRANSPARENCY_DISABLED,
      );

    drawn.svg.selectAll<SVGPathElement, d3.Chord>('.chord').style('opacity', ribbonOpacity);
  }

  /** The developer's color, as the Code City paints them. */
  private color(author: string): d3.RGBColor {
    const color = this.colors().get(author) ?? FALLBACK_DEVELOPER_COLOR;
    return d3.rgb(color >> 16, (color >> 8) & 0xff, color & 0xff);
  }

  private toggleSelectedAuthor(author: string): void {
    this.selectedAuthor.set(this.selectedAuthor() === author ? null : author);
  }
}
