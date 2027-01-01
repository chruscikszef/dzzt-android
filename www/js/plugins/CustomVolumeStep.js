/*:
 * @plugindesc v1.2.1 Przełącznik "Dokł. ustawienie głośności" (Wł./Wył.), krok co 1% i szybkie przewijanie.
 * @author GalaxyLIVAN
 *
 * @param Option Name
 * @type string
 * @desc Nazwa opcji przełącznikowej w menu Opcje.
 * @default Dokł. ustawienie głośności
 *
 * @param Default Enabled
 * @type boolean
 * @on Wł.
 * @off Wył.
 * @desc Domyślny stan przełącznika "Dokł. ustawienie głośności" przy pierwszym uruchomieniu.
 * @default true
 *
 * @param Volume Step
 * @type number
 * @min 1
 * @max 100
 * @desc O ile procent zmienia się wartość przy włączonym dokładnym ustawieniu (domyślnie 1).
 * @default 1
 *
 * @param Standard Step
 * @type number
 * @min 1
 * @max 100
 * @desc Krok głośności gdy przełącznik jest wyłączony (domyślnie 20 jak w RPG Maker MV).
 * @default 20
 *
 * @param Hold Delay Frames
 * @type number
 * @min 1
 * @max 120
 * @desc Po ilu klatkach (60 klatek = 1 sek.) przytrzymania zaczyna się szybkie przewijanie.
 * @default 22
 *
 * @param Hold Repeat Interval
 * @type number
 * @min 1
 * @max 60
 * @desc Co ile klatek następuje kolejny krok podczas przytrzymania (mniej = szybciej).
 * @default 3
 *
 * @param Hold Step Multiplier
 * @type number
 * @min 1
 * @max 50
 * @desc Mnożnik kroku podczas przytrzymania (1 = co 1%, 5 = co 5% przy szybkim przewijaniu).
 * @default 1
 *
 * @help
 * ============================================================================
 * CustomVolumeStep.js
 * ============================================================================
 * Dodaje do okna opcji przełącznik "Dokł. ustawienie głośności" (Wł. / Wył.):
 * - Wł.: regulacja głośności co Volume Step (domyślnie 1%) oraz szybkie
 *        przewijanie przy przytrzymaniu myszą lub dotykiem.
 * - Wył.: standardowy krok RPG Maker MV (domyślnie 20%) i zwykłe kliknięcia.
 */

(function() {
    'use strict';

    var parameters = PluginManager.parameters('CustomVolumeStep');
    var optionName = String(parameters['Option Name'] || 'Dokł. ustawienie głośności');
    var defaultEnabled = String(parameters['Default Enabled'] || 'true') === 'true';
    var volumeStep = Math.max(1, Math.min(100, Number(parameters['Volume Step'] || 1)));
    var standardStep = Math.max(1, Math.min(100, Number(parameters['Standard Step'] || 20)));
    var holdDelayFrames = Math.max(1, Number(parameters['Hold Delay Frames'] || 22));
    var holdRepeatInterval = Math.max(1, Number(parameters['Hold Repeat Interval'] || 3));
    var holdStepMultiplier = Math.max(1, Number(parameters['Hold Step Multiplier'] || 1));

    var FINE_VOLUME_SYMBOL = 'fineVolumeControl';

    // ------------------------------------------------------------------------
    // ConfigManager — zapis i odczyt stanu przełącznika w config.rpgsave
    // ------------------------------------------------------------------------
    ConfigManager.fineVolumeControl = defaultEnabled;

    var _ConfigManager_makeData = ConfigManager.makeData;
    ConfigManager.makeData = function() {
        var config = _ConfigManager_makeData.call(this);
        config.fineVolumeControl = this.fineVolumeControl;
        return config;
    };

    var _ConfigManager_applyData = ConfigManager.applyData;
    ConfigManager.applyData = function(config) {
        _ConfigManager_applyData.call(this, config);
        if (config.fineVolumeControl !== undefined) {
            this.fineVolumeControl = this.readFlag(config, 'fineVolumeControl');
        } else {
            this.fineVolumeControl = defaultEnabled;
        }
    };

    // ------------------------------------------------------------------------
    // Window_Options — dodanie przełącznika i obsługa kroku / przytrzymania
    // ------------------------------------------------------------------------
    var _Window_Options_makeCommandList = Window_Options.prototype.makeCommandList;
    Window_Options.prototype.makeCommandList = function() {
        _Window_Options_makeCommandList.call(this);
        this._insertFineVolumeOptionBeforeVolume();
    };

    Window_Options.prototype._insertFineVolumeOptionBeforeVolume = function() {
        if (!this._list || this._list.some(function(item) {
            return item && item.symbol === FINE_VOLUME_SYMBOL;
        })) {
            return;
        }

        var entry = { name: optionName, symbol: FINE_VOLUME_SYMBOL };
        var insertIndex = -1;

        for (var i = 0; i < this._list.length; i++) {
            var cmd = this._list[i];
            if (cmd && this.isVolumeSymbol(cmd.symbol)) {
                insertIndex = i;
                break;
            }
        }

        if (insertIndex >= 0) {
            this._list.splice(insertIndex, 0, entry);
        } else {
            this._list.push(entry);
        }
    };

    var _Window_Options_statusText = Window_Options.prototype.statusText;
    Window_Options.prototype.statusText = function(index) {
        var symbol = this.commandSymbol(index);
        if (symbol === FINE_VOLUME_SYMBOL) {
            return this.getConfigValue(symbol) ? 'Wł.' : 'Wył.';
        }
        return _Window_Options_statusText.call(this, index);
    };

    var _Window_Options_processOk = Window_Options.prototype.processOk;
    Window_Options.prototype.processOk = function() {
        var index = this.index();
        var symbol = this.commandSymbol(index);
        if (symbol === FINE_VOLUME_SYMBOL) {
            var value = this.getConfigValue(symbol);
            this.changeValue(symbol, !value);
            return;
        }
        _Window_Options_processOk.call(this);
    };

    var _Window_Options_volumeOffset = Window_Options.prototype.volumeOffset;
    Window_Options.prototype.volumeOffset = function() {
        if (ConfigManager.fineVolumeControl) {
            return volumeStep;
        }
        return standardStep;
    };

    Window_Options.prototype.isFineVolumeActive = function() {
        return Boolean(ConfigManager.fineVolumeControl);
    };

    Window_Options.prototype.isCustomPercentSymbol = function(symbol) {
        return this.isFineVolumeActive() && this.isVolumeSymbol(symbol);
    };

    Window_Options.prototype.wrapPercentValue = function(value) {
        var rounded = Math.round(value);
        if (rounded > 100) {
            return 0;
        }
        if (rounded < 0) {
            return 100;
        }
        return rounded;
    };

    Window_Options.prototype.setCustomPercentValue = function(symbol, value) {
        var wrapped = this.wrapPercentValue(value);
        if (this.getConfigValue(symbol) !== wrapped) {
            this.changeValue(symbol, wrapped);
        }
    };

    var _Window_Options_initialize = Window_Options.prototype.initialize;
    Window_Options.prototype.initialize = function() {
        _Window_Options_initialize.call(this);
        this._holdCandidate = false;
        this._holdFastActive = false;
        this._holdSymbol = null;
        this._holdIndex = -1;
        this._holdTimer = 0;
        this._holdRepeatTimer = 0;
        this._holdDirection = 1;
        this._holdStartX = 0;
    };

    var _Window_Options_processTouch = Window_Options.prototype.processTouch;
    Window_Options.prototype.processTouch = function() {
        if (!this.isOpenAndActive() || !this.isFineVolumeActive()) {
            this._resetPercentHoldState();
            _Window_Options_processTouch.call(this);
            return;
        }

        if (TouchInput.isTriggered()) {
            this._tryStartPercentCandidate();
        }

        if (this._holdCandidate) {
            if (TouchInput.isPressed()) {
                var currentX = this.canvasToLocalX(TouchInput.x);
                var dx = currentX - this._holdStartX;
                if (Math.abs(dx) > 16) {
                    this._holdDirection = dx > 0 ? 1 : -1;
                }

                this._holdTimer++;
                if (!this._holdFastActive && this._holdTimer >= holdDelayFrames) {
                    this._holdFastActive = true;
                    this._holdRepeatTimer = holdRepeatInterval;
                }

                if (this._holdFastActive) {
                    this._holdRepeatTimer++;
                    if (this._holdRepeatTimer >= holdRepeatInterval) {
                        this._holdRepeatTimer = 0;
                        var current = Number(this.getConfigValue(this._holdSymbol) || 0);
                        var step = volumeStep * holdStepMultiplier;
                        var next = this.wrapPercentValue(current + (this._holdDirection * step));
                        if (next !== current) {
                            this.setCustomPercentValue(this._holdSymbol, next);
                        }
                    }
                    return;
                }
            } else {
                if (!this._holdFastActive && this._holdSymbol) {
                    if (this.index() !== this._holdIndex) {
                        this.select(this._holdIndex);
                    }
                    if (this._holdDirection < 0) {
                        this.cursorLeft(true);
                    } else {
                        this.cursorRight(true);
                    }
                    this._resetPercentHoldState();
                    return;
                }
                this._resetPercentHoldState();
                return;
            }
        }

        _Window_Options_processTouch.call(this);
    };

    Window_Options.prototype._tryStartPercentCandidate = function() {
        this._resetPercentHoldState();

        var x = this.canvasToLocalX(TouchInput.x);
        var y = this.canvasToLocalY(TouchInput.y);
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
            return;
        }

        var index = this._findRowIndexAtLocalY(y);
        if (index < 0 || index >= this.maxItems()) {
            return;
        }

        var symbol = this.commandSymbol(index);
        if (!this.isCustomPercentSymbol(symbol)) {
            return;
        }

        var rect = this.itemRect(index);
        var relX = x - rect.x;

        this._holdCandidate = true;
        this._holdFastActive = false;
        this._holdSymbol = symbol;
        this._holdIndex = index;
        this._holdTimer = 0;
        this._holdRepeatTimer = 0;
        this._holdStartX = x;
        this._holdDirection = (relX < rect.width * 0.35) ? -1 : 1;
    };

    Window_Options.prototype._findRowIndexAtLocalY = function(localY) {
        var topRow = this.topRow();
        var maxPageRows = this.maxPageRows();
        for (var i = 0; i < maxPageRows; i++) {
            var index = topRow + i;
            if (index >= this.maxItems()) break;
            var rect = this.itemRect(index);
            if (localY >= rect.y && localY < rect.y + rect.height) {
                return index;
            }
        }
        return -1;
    };

    Window_Options.prototype._resetPercentHoldState = function() {
        this._holdCandidate = false;
        this._holdFastActive = false;
        this._holdSymbol = null;
        this._holdIndex = -1;
        this._holdTimer = 0;
        this._holdRepeatTimer = 0;
    };

    var _Window_Options_deactivate = Window_Options.prototype.deactivate;
    Window_Options.prototype.deactivate = function() {
        this._resetPercentHoldState();
        _Window_Options_deactivate.call(this);
    };

    var _Scene_Base_create = Scene_Base.prototype.create;
    Scene_Base.prototype.create = function() {
        _Scene_Base_create.call(this);
        if (Graphics._canvas && !Graphics._canvas._customVolumeContextBlocked) {
            Graphics._canvas._customVolumeContextBlocked = true;
            Graphics._canvas.addEventListener('contextmenu', function(e) {
                if (SceneManager._scene instanceof Scene_Options) {
                    e.preventDefault();
                }
            });
        }
    };
})();
