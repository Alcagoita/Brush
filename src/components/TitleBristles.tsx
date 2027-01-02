/**
 * TitleBristles — KAN-703
 *
 * The paint that stays on a brushed task: the swipe's own bristles, small,
 * behind its title. Render it before the title, inside a view that wraps it.
 */

import React, { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';
import { BODY_OPACITY, bristlePaths, STREAK_OPACITY, STREAK_WIDTH, TITLE_OVERRUN } from '../utils/bristles';

/** Room for the ends that reach past the title. An Svg cuts what leaves it. */
const PAD = TITLE_OVERRUN + 3;

interface TitleBristlesProps {
  /** The title's measured size. */
  width: number;
  height: number;
}

function TitleBristles({ width, height }: TitleBristlesProps) {
  const { palette } = useTheme();
  const paths = useMemo(() => bristlePaths(width, height, 'title'), [width, height]);
  if (!paths.body) { return null; }
  const w = width + PAD * 2;
  const h = height + PAD * 2;
  return (
    <Svg
      width={w}
      height={h}
      viewBox={`${-PAD} ${-PAD} ${w} ${h}`}
      style={{ position: 'absolute', left: -PAD, top: -PAD }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Path d={paths.body} stroke={palette.accent} strokeOpacity={BODY_OPACITY} strokeWidth={paths.thickness} strokeLinecap="round" fill="none" />
      <Path d={paths.streaks} stroke={palette.wetPaint} strokeOpacity={STREAK_OPACITY} strokeWidth={STREAK_WIDTH} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

export default React.memo(TitleBristles);
