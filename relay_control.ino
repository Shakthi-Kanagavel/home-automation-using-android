#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClient.h>

#define RELAY1 D4 // IN1
#define RELAY2 D2 // IN2

// WiFi credentials
const char *ssid = "realme 7 pro";
const char *password = "12345678";

// Flask server IP and port
const char *server = "172.31.92.194";
const int port = 5000;

void setup()
{
  Serial.begin(115200);

  // Setup relay pins
  pinMode(RELAY1, OUTPUT);
  pinMode(RELAY2, OUTPUT);

  // Start with relays OFF (active LOW)
  digitalWrite(RELAY1, HIGH);
  digitalWrite(RELAY2, HIGH);

  Serial.println("Relay WiFi control starting...");

  // Connect to WiFi
  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED)
  {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi connected!");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());
}

void loop()
{
  if (WiFi.status() == WL_CONNECTED)
  {
    WiFiClient client;
    HTTPClient http;

    // ---- RELAY1 ----
    String url1 = "http://" + String(server) + ":" + String(port) + "/api/devices/relay1";
    http.begin(client, url1);
    int code1 = http.GET();
    if (code1 == HTTP_CODE_OK)
    {
      String payload = http.getString();
      digitalWrite(RELAY1, (payload == "ON") ? LOW : HIGH);

      Serial.println("RELAY1 state: " + payload);
    }
    else
    {
      Serial.printf("RELAY1 request failed: %d\n", code1);
    }
    http.end();

    // ---- RELAY2 ----
    String url2 = "http://" + String(server) + ":" + String(port) + "/api/devices/relay2";
    http.begin(client, url2);
    int code2 = http.GET();
    if (code2 == HTTP_CODE_OK)
    {
      String state2 = http.getString();
      Serial.println("RELAY2 state: " + state2);
      digitalWrite(RELAY2, (state2 == "ON") ? LOW : HIGH);
    }
    else
    {
      Serial.printf("RELAY2 request failed: %d\n", code2);
    }
    http.end();
  }
  else
  {
    Serial.println("WiFi not connected!");
  }

  delay(3000); // poll every 3 seconds
}