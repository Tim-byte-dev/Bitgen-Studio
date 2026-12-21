#pragma once
#include "Arduino.h"
class Adafruit_GFX { public: void setCursor(int16_t, int16_t) {} void setTextSize(uint8_t) {} void setTextColor(uint16_t, uint16_t) {} size_t print(const String&) { return 0; } size_t print(const char*) { return 0; }
  void fillScreen(uint16_t) {} void setRotation(uint8_t) {} int16_t width() const { return 320; } int16_t height() const { return 240; } };
