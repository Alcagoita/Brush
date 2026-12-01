// expo-battery needs a native module that does not exist under Jest. Reports a
// full, unplugged battery unless a test says otherwise (KAN-516).
const subscription = () => ({ remove: jest.fn() });

module.exports = {
  BatteryState: { UNKNOWN: 0, UNPLUGGED: 1, CHARGING: 2, FULL: 3, NOT_CHARGING: 4 },
  getPowerStateAsync: jest.fn().mockResolvedValue({ batteryLevel: 1, batteryState: 1, lowPowerMode: false }),
  addBatteryLevelListener: jest.fn(subscription),
  addBatteryStateListener: jest.fn(subscription),
  addLowPowerModeListener: jest.fn(subscription),
};
