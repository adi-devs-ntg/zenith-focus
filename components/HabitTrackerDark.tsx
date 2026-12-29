import React from 'react';
import { HabitTracker, HabitTrackerProps } from './HabitTracker';

export type { HabitTrackerProps };

export const HabitTrackerDark: React.FC<HabitTrackerProps> = (props) => (
  <HabitTracker {...props} isBlackText={false} />
);
