#include <Arduino.h>
#include <TFT_eSPI.h>

#include "../config.h"

static_assert(TFT_DRIVER == DISPLAY_DRIVER, "User_Setup.h driver does not match config.h");
static_assert(TFT_MOSI == PIN_TFT_MOSI, "User_Setup.h TFT_MOSI does not match config.h");
static_assert(TFT_SCLK == PIN_TFT_SCLK, "User_Setup.h TFT_SCLK does not match config.h");
static_assert(TFT_CS == PIN_TFT_CS, "User_Setup.h TFT_CS does not match config.h");
static_assert(TFT_DC == PIN_TFT_DC, "User_Setup.h TFT_DC does not match config.h");
static_assert(TFT_RST == PIN_TFT_RST, "User_Setup.h TFT_RST does not match config.h");
static_assert(SPI_FREQUENCY == DISPLAY_SPI_FREQUENCY, "User_Setup.h SPI_FREQUENCY does not match config.h");

#if defined(DISPLAY_INVERSION_OFF) != defined(TFT_INVERSION_OFF)
#error "User_Setup.h TFT_INVERSION_OFF does not match config.h"
#endif

#if !defined(LOAD_FONT4) || !defined(LOAD_FONT7)
#error "User_Setup.h must load fonts 4 and 7"
#endif

constexpr uint8_t DISPLAY_FONT = 4;
constexpr uint8_t DISPLAY_TEXT_SIZE = 2;
constexpr int DISPLAY_MARGIN = 10;

constexpr int GAUGE_PWM = 0;
constexpr int GAUGE_SPEED = 1;
constexpr int GAUGE_CURRENT = 2;
constexpr int GAUGE_COUNT = 3;
constexpr int GAUGE_RADIUS = 100;
constexpr int GAUGE_THICKNESS = 18;
constexpr int GAUGE_CENTER_OFFSET_Y = 10;
constexpr int GAUGE_UNIT_OFFSET_Y = 40;
constexpr int GAUGE_TITLE_OFFSET_Y = 30;
constexpr int GAUGE_DOT_RADIUS = 4;
constexpr int GAUGE_DOT_SPACING = 16;
constexpr uint32_t GAUGE_START_ANGLE = 60;
constexpr uint32_t GAUGE_END_ANGLE = 300;
constexpr uint16_t GAUGE_TRACK_COLOR = 0x39E7;
constexpr uint8_t GAUGE_VALUE_FONT = 7;
constexpr uint8_t GAUGE_LABEL_FONT = 4;
constexpr float GAUGE_CURRENT_SMOOTHING = 0.1f;
constexpr int STATUS_DOT_RADIUS = 6;
constexpr int STATUS_DOT_MARGIN = 10;

struct DisplayGauge {
  const char *title;
  const char *unit;
  float minimum;
  float maximum;
  uint8_t decimals;
  uint16_t color;
};

static const DisplayGauge displayGauges[GAUGE_COUNT] = {
  {"PWM", "%", 0.0f, 100.0f, 1, TFT_GREEN},
  {"Velocidad", "m/s", 0.0f, 0.6f, 2, TFT_CYAN},
  {"Corriente", "mA", 32.0f, 150.0f, 0, TFT_ORANGE},
};

static TFT_eSPI tft;
static float gaugeValues[GAUGE_COUNT];
static int gaugeIndex;
static int gaugeAngle = -1;
static unsigned long gaugeShownMs;
static bool gaugeValueShown;
static float gaugeShownValue;
static int statusShown = -1;

static void InitializeDisplay(uint8_t rotation) {
  tft.init();
  tft.setRotation(rotation);
  tft.fillScreen(TFT_BLACK);
}

static void ClearDisplay() {
  tft.fillScreen(TFT_BLACK);
}

static void DrawDisplayTest() {
  int h = tft.height() / 4;
  tft.fillRect(0, 0, tft.width(), h, TFT_RED);
  tft.fillRect(0, h, tft.width(), h, TFT_GREEN);
  tft.fillRect(0, h * 2, tft.width(), h, TFT_BLUE);
  tft.fillRect(0, h * 3, tft.width(), tft.height() - h * 3, TFT_WHITE);
}

static void ShowDisplayText(const char *text) {
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.setTextSize(DISPLAY_TEXT_SIZE);
  tft.setTextPadding(tft.width() - DISPLAY_MARGIN);
  tft.drawString(text, DISPLAY_MARGIN, DISPLAY_MARGIN, DISPLAY_FONT);
}

static void ShowDisplayPercent(float percent) {
  char text[16];
  snprintf(text, sizeof(text), "%5.1f %%", percent);
  ShowDisplayText(text);
}

static int GaugeCenterX() {
  return tft.width() / 2;
}

static int GaugeCenterY() {
  return tft.height() / 2 + GAUGE_CENTER_OFFSET_Y;
}

static int GaugeAngle(float value, const DisplayGauge &gauge) {
  float ratio = constrain((value - gauge.minimum) / (gauge.maximum - gauge.minimum), 0.0f, 1.0f);
  return GAUGE_START_ANGLE + ratio * (GAUGE_END_ANGLE - GAUGE_START_ANGLE) + 0.5f;
}

static void DrawGaugeArc(int angle) {
  const DisplayGauge &gauge = displayGauges[gaugeIndex];
  int x = GaugeCenterX();
  int y = GaugeCenterY();
  int innerRadius = GAUGE_RADIUS - GAUGE_THICKNESS;
  if (gaugeAngle < 0) {
    tft.drawArc(x, y, GAUGE_RADIUS, innerRadius, GAUGE_START_ANGLE, angle, gauge.color, TFT_BLACK);
    tft.drawArc(x, y, GAUGE_RADIUS, innerRadius, angle, GAUGE_END_ANGLE, GAUGE_TRACK_COLOR, TFT_BLACK);
  } else if (angle > gaugeAngle) {
    tft.drawArc(x, y, GAUGE_RADIUS, innerRadius, gaugeAngle, angle, gauge.color, TFT_BLACK);
  } else {
    tft.drawArc(x, y, GAUGE_RADIUS, innerRadius, angle, gaugeAngle, GAUGE_TRACK_COLOR, TFT_BLACK);
  }
}

static void DrawGaugeValue() {
  const DisplayGauge &gauge = displayGauges[gaugeIndex];
  float shown = roundf(gaugeValues[gaugeIndex] * powf(10.0f, gauge.decimals));
  if (gaugeValueShown && shown == gaugeShownValue) return;
  gaugeValueShown = true;
  gaugeShownValue = shown;

  tft.setTextSize(1);
  tft.setTextDatum(MC_DATUM);
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.setTextPadding(tft.textWidth("888.8", GAUGE_VALUE_FONT));
  tft.drawFloat(gaugeValues[gaugeIndex], gauge.decimals, GaugeCenterX(), GaugeCenterY(), GAUGE_VALUE_FONT);
  tft.setTextPadding(0);
  tft.setTextDatum(TL_DATUM);
}

static void DrawGaugeLabels() {
  const DisplayGauge &gauge = displayGauges[gaugeIndex];
  int unitPadding = 0;
  int titlePadding = 0;
  for (int i = 0; i < GAUGE_COUNT; i++) {
    unitPadding = max(unitPadding, (int)tft.textWidth(displayGauges[i].unit, GAUGE_LABEL_FONT));
    titlePadding = max(titlePadding, (int)tft.textWidth(displayGauges[i].title, GAUGE_LABEL_FONT));
  }

  tft.setTextSize(1);
  tft.setTextDatum(MC_DATUM);
  tft.setTextColor(gauge.color, TFT_BLACK);
  tft.setTextPadding(unitPadding);
  tft.drawString(gauge.unit, GaugeCenterX(), GaugeCenterY() + GAUGE_UNIT_OFFSET_Y, GAUGE_LABEL_FONT);
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.setTextPadding(titlePadding);
  tft.drawString(gauge.title, GaugeCenterX(), tft.height() - GAUGE_TITLE_OFFSET_Y, GAUGE_LABEL_FONT);
  tft.setTextPadding(0);
  tft.setTextDatum(TL_DATUM);
}

static void DrawGaugeDots() {
  int x = GaugeCenterX() - GAUGE_DOT_SPACING * (GAUGE_COUNT - 1) / 2;
  int y = tft.height() - GAUGE_DOT_RADIUS * 2;
  for (int i = 0; i < GAUGE_COUNT; i++) {
    tft.fillCircle(x + i * GAUGE_DOT_SPACING, y, GAUGE_DOT_RADIUS, i == gaugeIndex ? TFT_WHITE : GAUGE_TRACK_COLOR);
  }
}

static void DrawGauge() {
  int angle = GaugeAngle(gaugeValues[gaugeIndex], displayGauges[gaugeIndex]);
  if (angle != gaugeAngle) DrawGaugeArc(angle);
  gaugeAngle = angle;
  DrawGaugeValue();
}

static void ShowGauge(int index) {
  gaugeIndex = (index % GAUGE_COUNT + GAUGE_COUNT) % GAUGE_COUNT;
  gaugeAngle = -1;
  gaugeValueShown = false;
  gaugeShownMs = millis();
  DrawGaugeLabels();
  DrawGaugeDots();
  DrawGauge();
}

static void ShowDisplayGauges(float pwmPercent, float speedMetersPerSecond, float currentMilliamps) {
  gaugeValues[GAUGE_PWM] = pwmPercent;
  gaugeValues[GAUGE_SPEED] = speedMetersPerSecond;
  gaugeValues[GAUGE_CURRENT] += (currentMilliamps - gaugeValues[GAUGE_CURRENT]) * GAUGE_CURRENT_SMOOTHING;
  DrawGauge();
}

static void UpdateDisplayCycle() {
  if (millis() - gaugeShownMs >= DISPLAY_CYCLE_MS) ShowGauge(gaugeIndex + 1);
}

static void ShowDisplayStatus(bool online) {
  if (statusShown == online) return;
  statusShown = online;
  tft.fillCircle(tft.width() - STATUS_DOT_MARGIN, STATUS_DOT_MARGIN, STATUS_DOT_RADIUS, online ? TFT_GREEN : TFT_BLUE);
}

static void PrintDisplay() {
  Serial.printf("Width: %d | Height: %d | Rotation: %d | Gauge: %d\n", tft.width(), tft.height(), tft.getRotation(), gaugeIndex);
}
