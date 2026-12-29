import React from 'react';
import { HabitTracker, HabitTrackerProps } from './HabitTracker';

export type { HabitTrackerProps };

export const HabitTrackerLight: React.FC<HabitTrackerProps> = (props) => (
  <HabitTracker {...props} isBlackText={true} />
);
