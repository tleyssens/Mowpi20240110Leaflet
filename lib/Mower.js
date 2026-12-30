const simulatie = process.env.MOWPI_HARDWARE !== "1";

let Gpio = null;
let Mes2 = null;

if (!simulatie) {
    Gpio = require("pigpio").Gpio;

    Mes2 = new Gpio(25, {
        mode: Gpio.OUTPUT,
    }); // als dit niet buiten de constructor staat werkt het niet ook niet als je this gebruikt !
}

class Mower {
  constructor() {
    this.simulatie = simulatie;
    this.state = "ready";
    this.wheelBaseCm = 65;
    this.mes = false;
    this.leftSpeed = 0;
    this.rightSpeed = 0;

    this.LMotor = null;
    this.RMotor = null;
    this.Mes1 = null;
    let lastLM = 0;
    let lastRM = 0;

    if (!simulatie) {
        const Motor = require("./TomMotor.js");

        this.LMotor = new Motor.Setup(11, 10, 9, 10, 255);
        this.RMotor = new Motor.Setup(26, 27, 17, 10, 255);

        this.Mes1 = new Gpio(18, {
            mode: Gpio.OUTPUT,
        });

        this.Mes1.digitalWrite(0);
        Mes2.servoWrite(1000);
    }

    console.log(
        "MowPi hardware:",
        simulatie ? "Simulatie" : "Raspberry Pi" 
    );
  }
  setMotorCommands(LM, RM) {
    // Controleer de motorcommando's
    if (!Number.isFinite(LM) || !Number.isFinite(RM)) {
        console.warn("Mower: ongeldig motorcommando", LM, RM);
        this.stop();
        return;
    }

    // Begrens op de bestaande motorschaal
    LM = Math.max(-255, Math.min(255, LM));
    RM = Math.max(-255, Math.min(255, RM));

    // Bewaar de commando's voor hardware en simulatie
    this.leftSpeed = LM;
    this.rightSpeed = RM;

    // Stuur de echte motoren uitsluitend in hardwaremodus aan
    if (!this.simulatie) {
        this.LMotor.drive(-LM);
        this.RMotor.drive(RM);
    }
    console.log(
      "Motorcommando:",
      "LM =", this.leftSpeed,
      "RM =", this.rightSpeed
    );

    this.state = "driving";
  }
  drive(LM, RM) {
    this.setMotorCommands(LM, RM);
  }

  stop() {
    this.leftSpeed = 0;
    this.rightSpeed = 0;

    if (!this.simulatie) {
        this.LMotor.drive(0);
        this.RMotor.drive(0);
    }

    this.state = "stopped";
  }

  cleanup() {
    if (!this.simulatie) {
      this.LMotor.cleanup();
      this.RMotor.cleanup();
    }
  }
  setMes(state) {
    this.mes = state;

    if (this.simulatie) {
        return;
    }

    if (state) {
      //messen starten
      this.Mes1.digitalWrite(1); //mes1 starten
      setTimeout(function () {
        //mes2 starten na 0,5 sec
        Mes2.servoWrite(1600); //1000 tot 2000 is de draaisnelheid van het mes
      }, 500);
    } else {
      //messen Stoppen
      this.Mes1.digitalWrite(0);
      Mes2.servoWrite(1000);
    }
  }
  setTarget(lat, lon) {
    this.target.lat = lat;
    this.target.lon = lon;
    this.state = "driveToTarget";
  }
  getState() {
    return this.state;
  }
  doUturn(side) {
    if (side === "R") {
      this.drive();
    }
  }
  // linear: m/s // source = ARDUMOWER
  // angular: rad/s
  // -------unicycle model equations----------
  //      L: wheel-to-wheel distance
  //     VR: right speed (m/s)
  //     VL: left speed  (m/s)
  //  omega: rotation speed (rad/s)
  //      V     = (VR + VL) / 2       =>  VR = V + omega * L/2
  //      omega = (VR - VL) / L       =>  VL = V - omega * L/2
  setLinearAngularSpeed(linear, angular, useLinearRamp) {
    //setLinearAngularSpeedTimeout = millis() + 1000;
    //setLinearAngularSpeedTimeoutActive = true;
    //if ((activateLinearSpeedRamp) && (useLinearRamp)) {
    //	linearSpeedSet = 0.9 * linearSpeedSet + 0.1 * linear;
    //} else {
    const linearSpeedSet = linear;
    //}
    const angularSpeedSet = angular;
    const rspeed = linearSpeedSet + angularSpeedSet * (this.wheelBaseCm / 100.0 / 2);
    const lspeed = linearSpeedSet - angularSpeedSet * (this.wheelBaseCm / 100.0 / 2);
    if (!this.simulatie) {
      this.LMotor.drive(lspeed);
      this.RMotor.drive(rspeed);
    }
    // voorlopig wachten omdat dit in m/s is en dit van -255 tot 255 
    // this.setMotorCommands(lspeed, rspeed);


    // RPM = V / (2*PI*r) * 60
    ///motorRightRpmSet =  rspeed / (PI*(((float)wheelDiameter)/1000.0)) * 60.0;
    ///motorLeftRpmSet = lspeed / (PI*(((float)wheelDiameter)/1000.0)) * 60.0;
    /*CONSOLE.print("setLinearAngularSpeed ");*/
  }
  getCircleSpeeds(left, radius) {
    radius = Math.abs(radius)
    let speed = ((radius - this.wheelBaseCm/2)/(radius + this.wheelBaseCm/2))*1
    let rspeed = 1
    let lspeed = 1
    if (left) {
      lspeed = speed
    } else rspeed = speed
    //console.log('in getCircleSpeeds left %s, radius, %s|  %s , %s', left, radius, lspeed, rspeed)
    return [lspeed, rspeed]
  }
}
module.exports = new Mower();
