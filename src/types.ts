/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Attendee {
  id: string;
  name: string;
  shiftId: string;
  guests: number;
  timestamp: string;
}

export interface Shift {
  id: string;
  name: string;
  limit: number;
  currentCount: number;
}
