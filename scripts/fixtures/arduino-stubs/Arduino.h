// Stand-in for the arduino-esp32 core - ONLY so a PC compiler can check a generated sketch's C++ (scripts/test-nodes493-cc.js).
// The names and signatures a 🧩 Nodes sketch uses, as arduino-esp32 3.x declares them; nothing here runs.
#pragma once
#include <cstdint>
#include <cstddef>
#include <cmath>
#include <cstring>
#include <cstdlib>
#include <string>
#include <algorithm>
#define ESP_ARDUINO_VERSION_MAJOR 3
#define HIGH 0x1
#define LOW 0x0
#define INPUT 0x01
#define OUTPUT 0x03
#define INPUT_PULLUP 0x05
#define FALLING 0x02
#define RISING 0x01
#define CHANGE 0x03
#define IRAM_ATTR
#define MSBFIRST 1
void shiftOut(uint8_t, uint8_t, uint8_t, uint8_t);
using std::min; using std::max;
template <class T, class L, class H> T constrain(T x, L a, H b) { return x < a ? a : (x > b ? b : x); }
long map(long x, long a, long b, long c, long d);
long random(long a, long b);
unsigned long millis(); void delay(unsigned long);
int digitalRead(uint8_t); void digitalWrite(uint8_t, uint8_t); void pinMode(uint8_t, uint8_t);
uint16_t analogRead(uint8_t); void analogWrite(uint8_t, int);
int digitalPinToInterrupt(int); void attachInterrupt(uint8_t, void (*)(void), int);
void rgbLedWrite(uint8_t, uint8_t, uint8_t, uint8_t);
class String {
 public:
  std::string s;
  String(const char* c = "") : s(c) {}
  String(const std::string& x) : s(x) {}
  String(int v) : s(std::to_string(v)) {} String(long v) : s(std::to_string(v)) {} String(unsigned long v) : s(std::to_string(v)) {}
  String(unsigned int v) : s(std::to_string(v)) {} String(float v) : s(std::to_string(v)) {} String(double v) : s(std::to_string(v)) {}
  String(bool v) : s(v ? "1" : "0") {} String(uint16_t v) : s(std::to_string(v)) {}
  String& operator+=(const String& o) { s += o.s; return *this; }
  const char* c_str() const { return s.c_str(); }
};
inline String operator+(const String& a, const String& b) { return String(a.s + b.s); }
inline String operator+(const char* a, const String& b) { return String(std::string(a) + b.s); }
struct HardwareSerial { void begin(unsigned long) {} size_t println(const String&) { return 0; } size_t println(const char*) { return 0; } size_t print(const String&) { return 0; } };
extern HardwareSerial Serial;
