#pragma once
#include "SPI.h"
class TS_Point { public: int16_t x = 0, y = 0, z = 0; };
class XPT2046_Touchscreen { public: XPT2046_Touchscreen(uint8_t, uint8_t = 255) {} bool begin(SPIClass& = SPI) { return true; } TS_Point getPoint() { return TS_Point(); } bool touched() { return false; } void setRotation(uint8_t) {} };
