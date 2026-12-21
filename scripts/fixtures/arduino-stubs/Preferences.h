#pragma once
#include "Arduino.h"
class Preferences { public: bool begin(const char*, bool = false) { return true; } void end() {} size_t putFloat(const char*, float) { return 4; } float getFloat(const char*, float d = NAN) { return d; } };
