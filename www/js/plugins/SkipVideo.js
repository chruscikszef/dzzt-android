//=============================================================================
// GalaxyLIVAN_VideoTripleTapSkip.js
//=============================================================================
/*:
 * @plugindesc v1.0.0 Pomijanie wideo po 2x Enter lub 3x stuknięciu na ekranie dotykowym.
 * @author GalaxyLIVAN
 *
 * @param Tap Window (ms)
 * @desc Maksymalny odstęp w milisekundach między kolejnymi stuknięciami / wciśnięciami.
 * @type number
 * @min 150
 * @max 2000
 * @default 450
 *
 * @param Required Taps
 * @desc Liczba stuknięć palcem pod rząd wymagana do pominięcia wideo.
 * @type number
 * @min 2
 * @max 10
 * @default 3
 *
 * @param Required Key Presses
 * @desc Liczba naciśnięć Enter / OK pod rząd wymagana do pominięcia wideo.
 * @type number
 * @min 2
 * @max 10
 * @default 2
 *
 * @param Debug Log
 * @desc Wypisuje informacje o licznikach i pominięciu wideo w konsoli.
 * @type boolean
 * @default false
 *
 * @help
 * GalaxyLIVAN_VideoTripleTapSkip.js
 *
 * Pozwala pominąć aktualnie odtwarzany plik wideo (np. cutscenkę lub creditsy)
 * na dwa sposoby:
 * - Ekran dotykowy (Android): 3 szybkie stuknięcia palcem pod rząd.
 * - Klawiatura / przycisk OK: 2 szybkie naciśnięcia Enter (lub innego klawisza 'ok').
 *
 * Licznik resetuje się automatycznie, gdy przerwa między kolejnymi akcjami
 * będzie dłuższa niż "Tap Window (ms)" albo gdy wideo się zakończy.
 */

(function() {
    "use strict";

    var parameters = PluginManager.parameters("GalaxyLIVAN_VideoTripleTapSkip");
    var tapWindowMs = Number(parameters["Tap Window (ms)"] || 450);
    var requiredTaps = Number(parameters["Required Taps"] || 3);
    var requiredKeyPresses = Number(parameters["Required Key Presses"] || 2);
    var debugLog = String(parameters["Debug Log"] || "false") === "true";

    function logMsg(msg) {
        if (debugLog && window.console) {
            console.log("[VideoTripleTapSkip] " + msg);
        }
    }

    var _Graphics_playVideo = Graphics.playVideo;
    Graphics.playVideo = function(src) {
        _Graphics_playVideo.call(this, src);
        this._attachTripleTapSkip();
    };

    var _Graphics_onVideoEnd = Graphics._onVideoEnd;
    Graphics._onVideoEnd = function() {
        this._detachTripleTapSkip();
        _Graphics_onVideoEnd.call(this);
    };

    Graphics._attachTripleTapSkip = function() {
        this._detachTripleTapSkip();

        var video = this._video;
        if (!video) return;

        var self = this;
        var touchCount = 0;
        var lastTouchTime = 0;
        var keyCount = 0;
        var lastKeyTime = 0;
        var isSkipping = false;

        function performSkip(sourceLabel) {
            if (isSkipping) return;
            isSkipping = true;
            touchCount = 0;
            keyCount = 0;
            logMsg("Pominięto wideo (" + sourceLabel + ").");
            self._detachTripleTapSkip();
            self._onVideoEnd();
        }

        function handleTouchStart(event) {
            if (isSkipping) return;
            if (event && event.cancelable) {
                event.preventDefault();
            }

            var now = Date.now();
            if (now - lastTouchTime <= tapWindowMs) {
                touchCount += 1;
            } else {
                touchCount = 1;
            }
            lastTouchTime = now;

            logMsg("Stuknięcie: " + touchCount + "/" + requiredTaps);

            if (touchCount >= requiredTaps) {
                performSkip("3x tap");
            }
        }

        function handleKeyDown(event) {
            if (isSkipping) return;
            if (!event || event.repeat) return;

            var isEnterKey = event.key === "Enter" || event.keyCode === 13;
            var mappedName = Input.keyMapper[event.keyCode];
            var isOkAction = isEnterKey || mappedName === "ok";

            if (!isOkAction) return;

            var now = Date.now();
            if (now - lastKeyTime <= tapWindowMs) {
                keyCount += 1;
            } else {
                keyCount = 1;
            }
            lastKeyTime = now;

            logMsg("Wciśnięcie OK/Enter: " + keyCount + "/" + requiredKeyPresses);

            if (keyCount >= requiredKeyPresses) {
                performSkip("2x Enter");
            }
        }

        this._videoSkipTouchHandler = handleTouchStart;
        this._videoSkipKeyHandler = handleKeyDown;

        video.addEventListener("touchstart", handleTouchStart, { passive: false });
        window.addEventListener("keydown", handleKeyDown, false);
    };

    Graphics._detachTripleTapSkip = function() {
        if (this._video && this._videoSkipTouchHandler) {
            this._video.removeEventListener("touchstart", this._videoSkipTouchHandler, { passive: false });
        }
        if (this._videoSkipKeyHandler) {
            window.removeEventListener("keydown", this._videoSkipKeyHandler, false);
        }
        this._videoSkipTouchHandler = null;
        this._videoSkipKeyHandler = null;
    };
})();
