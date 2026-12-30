/**
 * MallNearbyCard — KAN-514
 *
 * What Today shows instead of NearbyCard while the user is inside a shopping
 * centre (KAN-513). Each row is an open task the centre can solve: the task,
 * then the place and its FLOOR — never a distance. GPS can't tell floors
 * apart under a roof, and many units sit on the centre's own coordinate, so a
 * distance here would be invented (docs/KAN-512-mall-floors.md).
 *
 * Layout mirrors NearbyCard (1 px border, no shadow, PoiIcon tiles, Geist) in
 * its own colour family (`mall*` tokens). No floor section headers: rows are
 * sorted lowest floor first and each carries its own floor, so a row that
 * swaps to another floor never jumps section.
 *
 * "Try another place" lives on each row and swaps that row only, wrapping
 * after the last candidate. The choice is held in component state for this
 * visit — Today remounts the card per centre, so the next entry starts over,
 * and nothing is ever stored (no place is pinned).
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
  type AccessibilityActionEvent, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';
import { PoiIcon } from './AppIcon';
import { COPY } from '../constants/copy';
import { hasList, thingsLine } from '../services/taskList';
import type { Task } from '../types';
import { formatFloors, nextCandidateIndex, type MallRow } from '../services/mallSuggestions';

interface MallNearbyCardProps {
  centreName: string;
  rows: MallRow[];
  /** Same contract as NearbyCard: tells Today whether the card shows anything. */
  onHasContent?: (has: boolean) => void;
  /** KAN-706: opens the list inside a task from its row. */
  onOpenList?: (task: Task) => void;
}

/** Most rows on one page (KAN-522): more than this and the row area becomes a pager. */
export const MALL_PAGE_SIZE = 3;
const DOT = 6;
// Page margin 22 ×2 + card padding 16 ×2: the row area's width before onLayout.
const ROW_AREA_INSET = 22 * 2 + 16 * 2;

/**
 * Rows split into the fewest pages of at most `size`, spread evenly, the extra
 * rows going to the earlier pages: 4 → 2+2, 5 → 3+2, 7 → 3+2+2. A lone row on
 * the last page left the card feeling unfinished (owner, 2026-12-02). Order kept.
 */
export function chunkRows<T>(rows: T[], size: number = MALL_PAGE_SIZE): T[][] {
  const count = Math.ceil(rows.length / size);
  const base = count === 0 ? 0 : Math.floor(rows.length / count);
  const extra = rows.length - base * count;
  const pages: T[][] = [];
  let at = 0;
  for (let p = 0; p < count; p++) {
    const take = base + (p < extra ? 1 : 0);
    pages.push(rows.slice(at, at + take));
    at += take;
  }
  return pages;
}

const TRY_ANOTHER_LINE_H = 16;
// A bordered button of 16 + 2×4 px text box (KAN-522); the slack brings it to 44.
const TRY_ANOTHER_V_PAD = 4;
const TRY_ANOTHER_HIT_SLOP = { top: 10, bottom: 10, left: 8, right: 8 };

function MallRowView({ row, isLast, selectedKey, onSelect, onOpenList }: {
  row: MallRow; isLast: boolean; selectedKey: string | undefined; onSelect: (taskId: string, key: string) => void;
  onOpenList?: (task: Task) => void;
}) {
  const { palette } = useTheme();
  // The chosen place is held by its stable key, not its position: Today
  // rebuilds the candidates when tasks or the inventory change, and an index
  // would then point at a different place. A key no longer offered falls
  // back to the first candidate. The card owns the choice (KAN-522), so a row
  // that moves between pages, or between the list and a page, keeps it.
  const found = selectedKey === undefined ? -1 : row.candidates.findIndex(c => c.key === selectedKey);
  const index = found < 0 ? 0 : found;
  const candidate = row.candidates[index];
  const floorLine = formatFloors(candidate.floors, COPY.mallNearbyCard);
  const placeLine = floorLine ? `${candidate.name} · ${floorLine}` : candidate.name;

  const things = thingsLine(row.task);
  const opensList = !!onOpenList && hasList(row.task);

  return (
    <View
      style={[styles.row, !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.mallTint2 }]}
      accessible={false}>
      <View style={[styles.tile, { backgroundColor: palette.mallTile }]}>
        <PoiIcon type={candidate.poiType} color={palette.onAccent} size={20} />
      </View>
      <View style={styles.rowText}>
        <Pressable
          disabled={!opensList}
          style={opensList && styles.opensList}
          onPress={() => onOpenList?.(row.task)}
          accessible={opensList}
          accessibilityRole={opensList ? 'button' : undefined}
          accessibilityLabel={opensList ? `${COPY.mallNearbyCard.rowA11y(row.task.title, placeLine)}${things ? `, ${things}` : ''}` : undefined}>
          <Text
            style={[styles.taskTitle, { color: palette.text }]}
            numberOfLines={2}
            accessibilityLabel={COPY.mallNearbyCard.rowA11y(row.task.title, placeLine)}>
            {row.task.title}
          </Text>
          {things ? (
            <Text style={[styles.placeLine, styles.things, { color: palette.mallText }]} numberOfLines={1}>{things}</Text>
          ) : null}
          <Text style={[styles.placeLine, { color: palette.mallAccent }]} numberOfLines={1}>
            {placeLine}
          </Text>
        </Pressable>
        {row.candidates.length > 1 && (
          <Pressable
            style={({ pressed }) => [
              styles.tryAnother,
              { borderColor: palette.mallBorder, opacity: pressed ? 0.6 : 1 },
            ]}
            // A small bordered button with a 44 px target. The row's own padding
            // holds the slack, so a parent's bounds never cut it off.
            hitSlop={TRY_ANOTHER_HIT_SLOP}
            onPress={() => onSelect(row.task.id, row.candidates[nextCandidateIndex(index, row.candidates.length)].key)}
            accessibilityRole="button"
            accessibilityLabel={COPY.mallNearbyCard.tryAnotherPlaceA11y(row.task.title)}>
            <Text style={[styles.tryAnotherLabel, { color: palette.mallText }]}>
              {COPY.mallNearbyCard.tryAnotherPlace}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function MallNearbyCard({ centreName, rows, onHasContent, onOpenList }: MallNearbyCardProps) {
  const { palette } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const hasContent = rows.length > 0;
  useEffect(() => { onHasContent?.(hasContent); }, [hasContent, onHasContent]);

  // The place chosen per task for this visit; the card remounts per centre.
  const [selections, setSelections] = useState<Record<string, string>>({});
  const onSelect = useCallback((taskId: string, key: string) => {
    setSelections(prev => ({ ...prev, [taskId]: key }));
  }, []);

  const pages = chunkRows(rows);
  const paged = pages.length > 1;
  const scrollRef = useRef<ScrollView>(null);
  const [areaWidth, setAreaWidth] = useState(0);
  const [pageIndex, setPageIndex] = useState(0);
  // The row area is as tall as its tallest page, so the box never resizes
  // while swiping. One entry per page, kept so a shrinking page is re-measured.
  const [pageHeights, setPageHeights] = useState<number[]>([]);

  const width = areaWidth > 0 ? areaWidth : windowWidth - ROW_AREA_INSET;
  const current = Math.min(pageIndex, pages.length - 1);
  const areaHeight = paged ? Math.max(0, ...pageHeights.slice(0, pages.length)) : 0;

  // Rows can drop while the card is open; a page that is gone sends us to the last one.
  useEffect(() => {
    if (!paged) {
      if (pageIndex !== 0) { setPageIndex(0); }
      return;
    }
    if (pageIndex !== current) {
      setPageIndex(current);
      scrollRef.current?.scrollTo({ x: current * width, animated: false });
    }
  }, [paged, pageIndex, current, width]);

  const goToPage = useCallback((next: number) => {
    const target = Math.max(0, Math.min(pages.length - 1, next));
    setPageIndex(target);
    scrollRef.current?.scrollTo({ x: target * width, animated: false });
  }, [pages.length, width]);

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setPageIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };
  const onPageLayout = (i: number) => (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setPageHeights(prev => {
      if (prev[i] === h) { return prev; }
      const next = prev.slice();
      next[i] = h;
      return next;
    });
  };
  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') { goToPage(current + 1); }
    if (e.nativeEvent.actionName === 'decrement') { goToPage(current - 1); }
  };

  if (!hasContent) { return null; }

  return (
    <View
      style={[styles.card, { backgroundColor: palette.mallTint, borderColor: palette.mallBorder }]}
      testID="mall-nearby-card">
      <Text style={[styles.title, { color: palette.mallText }]} numberOfLines={2}>
        {COPY.mallNearbyCard.title(centreName)}
      </Text>
      <Text style={[styles.count, { color: palette.mallAccent }]}>
        {COPY.mallNearbyCard.waitingHere(rows.length)}
      </Text>
      {paged ? (
        <>
          <View
            style={[styles.rowArea, areaHeight > 0 && { height: areaHeight }]}
            onLayout={(e: LayoutChangeEvent) => setAreaWidth(e.nativeEvent.layout.width)}
            testID="mall-row-area">
            <ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onMomentumScrollEnd}
              contentContainerStyle={styles.pages}>
              {pages.map((page, p) => (
                <View
                  key={p}
                  style={{ width }}
                  onLayout={onPageLayout(p)}
                  accessibilityElementsHidden={p !== current}
                  importantForAccessibility={p === current ? 'auto' : 'no-hide-descendants'}>
                  {page.map((row, i) => (
                    <MallRowView
                      key={row.task.id} row={row} isLast={i === page.length - 1}
                      selectedKey={selections[row.task.id]} onSelect={onSelect} onOpenList={onOpenList}
                    />
                  ))}
                </View>
              ))}
            </ScrollView>
          </View>
          {/* The one adjustable control: it sits beside the rows, not around them,
              so each "Try another place" button stays reachable by a screen reader. */}
          <View
            style={styles.dots}
            accessible
            accessibilityRole="adjustable"
            accessibilityValue={{ text: COPY.mallNearbyCard.pageA11y(current + 1, pages.length) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={onAccessibilityAction}
            testID="mall-page-dots">
            {pages.map((_, p) => (
              <View
                key={p}
                style={[styles.dot, { backgroundColor: p === current ? palette.mallAccent : palette.mallBorder }]}
              />
            ))}
          </View>
        </>
      ) : (
        rows.map((row, i) => (
          <MallRowView
            key={row.task.id} row={row} isLast={i === rows.length - 1}
            selectedKey={selections[row.task.id]} onSelect={onSelect} onOpenList={onOpenList}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    // Same outer margins as NearbyCard: equal at start and end.
    marginHorizontal: spacing.page,
    marginTop:    14,
    borderRadius: radius.card,
    borderWidth:  StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop:   14,
    paddingBottom: 4,
  },
  title: {
    fontSize:   15,
    fontWeight: '500',
    fontFamily: 'Geist-Medium',
  },
  count: {
    fontSize:    12,
    fontFamily:  'Geist-Regular',
    fontVariant: ['tabular-nums'],
    marginTop:   2,
    marginBottom: 6,
  },
  rowArea: { overflow: 'hidden' },
  pages: { alignItems: 'flex-start' },
  dots: {
    flexDirection:  'row',
    justifyContent: 'center',
    gap:            DOT,
    paddingVertical: 10,
    marginBottom:   2,
  },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  row: {
    flexDirection: 'row',
    alignItems:    'flex-start',
    paddingVertical: 10,
    gap:           12,
  },
  tile: {
    width:          36,
    height:         36,
    borderRadius:   radius.listIcon,
    alignItems:     'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  taskTitle: {
    fontSize:   14,
    fontWeight: '500',
    fontFamily: 'Geist-Medium',
  },
  opensList: { minHeight: 44, justifyContent: 'center' },
  things: { fontVariant: ['tabular-nums'] },
  placeLine: {
    fontSize:    12,
    fontFamily:  'Geist-Regular',
    fontVariant: ['tabular-nums'],
    marginTop:   2,
  },
  tryAnother: {
    alignSelf:         'flex-start',
    marginTop:         8,
    borderWidth:       StyleSheet.hairlineWidth,
    borderRadius:      radius.ctaBtn,
    paddingHorizontal: 10,
    paddingVertical:   TRY_ANOTHER_V_PAD,
  },
  tryAnotherLabel: {
    fontSize:   12,
    lineHeight: TRY_ANOTHER_LINE_H,
    fontFamily: 'Geist-Regular',
  },
});
