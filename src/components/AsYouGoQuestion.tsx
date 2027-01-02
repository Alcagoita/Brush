/**
 * AsYouGoQuestion — KAN-708
 *
 * "Just one, or as you go?", under the place of a task that is somewhere to
 * visit. In the quick to-do and in the full form.
 */

import React from 'react';
import { COPY } from '../constants/copy';
import TwoAnswers from './TwoAnswers';

export default function AsYouGoQuestion({ poi, value, onChange }: { poi: string; value: boolean; onChange: (asYouGo: boolean) => void }) {
  return (
    <TwoAnswers
      testID="as-you-go"
      question={COPY.asYouGo.question(poi)}
      answers={[
        { value: true, label: COPY.asYouGo.asYouGo },
        { value: false, label: COPY.asYouGo.justOne(poi) },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}
