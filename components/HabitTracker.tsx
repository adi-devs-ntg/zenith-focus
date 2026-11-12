import React from 'react';
import { Habit, UserStats } from '../types';
import { HabitTrackerDark } from './HabitTrackerDark';
import { HabitTrackerLight } from './HabitTrackerLight';

export interface HabitTrackerProps {
  stats: UserStats;
  onUpdateHabits: (habits: Habit[]) => void;
  onToggleHabitWidget?: () => void;
  isBlackText?: boolean;
}

const HabitTrackerComponent: React.FC<HabitTrackerProps> = (props) => {
  // Determine whether Light theme or Dark theme is active
  const isLight = props.isBlackText !== undefined 
    ? props.isBlackText 
    : (typeof window !== 'undefined' && (
        localStorage.getItem('zenith_text_color_mode') === 'black' ||
        document.body.classList.contains('black-text-mode') ||
        document.querySelector('.black-text-mode') !== null
      ));

  return isLight ? (
    <HabitTrackerLight {...props} />
  ) : (
    <HabitTrackerDark {...props} />
  );
};

export const HabitTracker = React.memo(HabitTrackerComponent);
export default HabitTracker;
