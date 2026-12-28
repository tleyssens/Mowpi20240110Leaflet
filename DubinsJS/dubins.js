export var SegmentType;
(function (SegmentType) {
    SegmentType[SegmentType["L_SEG"] = 0] = "L_SEG";
    SegmentType[SegmentType["S_SEG"] = 1] = "S_SEG";
    SegmentType[SegmentType["R_SEG"] = 2] = "R_SEG";
})(SegmentType || (SegmentType = {}));
/* The segment types for each of the Path types */
export const DIRDATA = [
    [SegmentType.L_SEG, SegmentType.S_SEG, SegmentType.L_SEG],
    [SegmentType.L_SEG, SegmentType.S_SEG, SegmentType.R_SEG],
    [SegmentType.R_SEG, SegmentType.S_SEG, SegmentType.L_SEG],
    [SegmentType.R_SEG, SegmentType.S_SEG, SegmentType.R_SEG],
    [SegmentType.R_SEG, SegmentType.L_SEG, SegmentType.R_SEG],
    [SegmentType.L_SEG, SegmentType.R_SEG, SegmentType.L_SEG]
];
export var DubinsPathType;
(function (DubinsPathType) {
    DubinsPathType[DubinsPathType["LSL"] = 0] = "LSL";
    DubinsPathType[DubinsPathType["LSR"] = 1] = "LSR";
    DubinsPathType[DubinsPathType["RSL"] = 2] = "RSL";
    DubinsPathType[DubinsPathType["RSR"] = 3] = "RSR";
    DubinsPathType[DubinsPathType["RLR"] = 4] = "RLR";
    DubinsPathType[DubinsPathType["LRL"] = 5] = "LRL";
})(DubinsPathType || (DubinsPathType = {}));
export var ERROR_CODE;
(function (ERROR_CODE) {
    ERROR_CODE[ERROR_CODE["EDUBOK"] = 0] = "EDUBOK";
    ERROR_CODE[ERROR_CODE["EDUBCOCONFIGS"] = 1] = "EDUBCOCONFIGS";
    ERROR_CODE[ERROR_CODE["EDUBPARAM"] = 2] = "EDUBPARAM";
    ERROR_CODE[ERROR_CODE["EDUBBADRHO"] = 3] = "EDUBBADRHO";
    ERROR_CODE[ERROR_CODE["EDUBNOPATH"] = 4] = "EDUBNOPATH"; /* no connection between configurations with this word */
})(ERROR_CODE || (ERROR_CODE = {}));
const M_PI = 3.14159265358979323846264338327950288;
function fmodr(x, y) {
    return x - y * Math.floor(x / y);
}
function mod2pi(theta) {
    return fmodr(theta, 2 * M_PI);
}
class Dubins {
    constructor() {
        // _Q: config
        this._C_DEFAULT_DOUBLE = 0.0; // I'm pretty sure JS just reverts this to `0` right away, but this is the default val of a double in C
        this._DEFAULT_CONFIG = [this._C_DEFAULT_DOUBLE, this._C_DEFAULT_DOUBLE, this._C_DEFAULT_DOUBLE];
        this._NS_IN = {
            alpha: this._C_DEFAULT_DOUBLE,
            beta: this._C_DEFAULT_DOUBLE,
            d: this._C_DEFAULT_DOUBLE,
            sa: this._C_DEFAULT_DOUBLE,
            sb: this._C_DEFAULT_DOUBLE,
            ca: this._C_DEFAULT_DOUBLE,
            cb: this._C_DEFAULT_DOUBLE,
            c_ab: this._C_DEFAULT_DOUBLE,
            d_sq: this._C_DEFAULT_DOUBLE
        };
    }
    _printConfiguration(q, x) {
        console.log(q[0], q[1], q[2], x);
        return 0;
    }
    shortestAndSample(start, end, turning_radius, step_size, callback) {
        const ret = this.dubins_shortest_path(start, end, turning_radius);
        return this.dubins_path_sample_many(ret[1], step_size, callback);
    }
    dubins_shortest_path(user_FIRST, user_LAST, turning_radius) {
        let errcode;
        let segLength = this._DEFAULT_CONFIG;
        let cost;
        let best_cost = Number.POSITIVE_INFINITY;
        let best_word = -1;
        errcode = this.dubins_intermediate_results(user_FIRST, user_LAST, turning_radius); // tested, works
        let path = {
            qi: user_FIRST,
            segLength: this._DEFAULT_CONFIG,
            rho: turning_radius,
            type: -415393080
        };
        if (errcode != ERROR_CODE.EDUBOK) {
            return [errcode, path];
        }
        for (let i = 0; i < 6; i++) {
            let pathType = i;
            let ret = this.dubins_word(pathType, segLength);
            errcode = ret[0];
            segLength = ret[1];
            if (errcode == ERROR_CODE.EDUBOK) {
                cost = segLength[0] + segLength[1] + segLength[2];
                // console.log("best_cost, cost, pathType: ", best_cost, cost, pathType)
                if (cost < best_cost) {
                    best_word = i;
                    best_cost = cost;
                    path.segLength = segLength;
                    path.type = pathType;
                }
            }
        }
        if (best_word == -1) {
            return [ERROR_CODE.EDUBNOPATH, path];
        }
        return [ERROR_CODE.EDUBOK, path];
    }
    dubins_intermediate_results(q0, q1, rho) {
        // used to take `in` but now access class attr _NS_IN
        let dx, dy, D, d, theta, alpha, beta;
        if (rho <= 0.0) {
            return ERROR_CODE.EDUBBADRHO;
        }
        dx = q1[0] - q0[0];
        dy = q1[1] - q0[1];
        D = Math.sqrt(dx * dx + dy * dy);
        d = D / rho;
        theta = 0;
        /* test required to prevent domain errors if dx=0 and dy=0 */
        if (d > 0) {
            theta = mod2pi(Math.atan2(dy, dx));
        }
        alpha = mod2pi(q0[2] - theta);
        beta = mod2pi(q1[2] - theta);
        this._NS_IN.alpha = alpha;
        this._NS_IN.beta = beta;
        this._NS_IN.d = d;
        this._NS_IN.sa = Math.sin(alpha);
        this._NS_IN.sb = Math.sin(beta);
        this._NS_IN.ca = Math.cos(alpha);
        this._NS_IN.cb = Math.cos(beta);
        this._NS_IN.c_ab = Math.cos(alpha - beta);
        this._NS_IN.d_sq = d * d;
        return ERROR_CODE.EDUBOK;
    }
    dubins_path_sample_many(path, stepSize, cb) {
        let retcode;
        let ret;
        let q = this._DEFAULT_CONFIG;
        let x = 0.0;
        let length = this.dubins_path_length(path);
        while (x < length) {
            ret = this.dubins_path_sample(path, x, q);
            if (ret[0] === ERROR_CODE.EDUBOK) {
                q = ret[1];
            }
            retcode = cb(q, x);
            if (retcode != ERROR_CODE.EDUBOK) {
                return retcode;
            }
            x += stepSize;
        }
        return ERROR_CODE.EDUBOK;
    }
    dubins_path_length(path) {
        if (path.rho <= 0)
            throw new Error(`Rho: ${path.rho}`);
        let length = 0;
        length += path.segLength[0];
        length += path.segLength[1];
        length += path.segLength[2];
        length = length * path.rho;
        return length;
    }
    dubins_segment(t, qi, qt_i, type) {
        if (qt_i.length < 3)
            throw new Error(`QT ${qt_i}`);
        let qt = qt_i.slice();
        let st = Math.sin(qi[2]);
        let ct = Math.cos(qi[2]);
        if (type == SegmentType.L_SEG) {
            qt[0] = +Math.sin(qi[2] + t) - st;
            qt[1] = -Math.cos(qi[2] + t) + ct;
            qt[2] = t;
        }
        else if (type == SegmentType.R_SEG) {
            qt[0] = -Math.sin(qi[2] - t) + st;
            qt[1] = +Math.cos(qi[2] - t) - ct;
            qt[2] = -t;
        }
        else if (type == SegmentType.S_SEG) {
            qt[0] = ct * t;
            qt[1] = st * t;
            qt[2] = 0.0;
        }
        qt[0] += qi[0];
        qt[1] += qi[1];
        qt[2] += qi[2];
        return qt;
    }
    dubins_path_sample(path, t, q_i) {
        if (q_i.length < 3)
            throw new Error(`Q ${q_i}`);
        let q = q_i.slice();
        /* tprime is the normalised variant of the parameter t */
        let tprime = t / path.rho;
        let qi = this._DEFAULT_CONFIG;
        let q1 = this._DEFAULT_CONFIG; /* end-of segment 1 */
        let q2 = this._DEFAULT_CONFIG; /* end-of segment 2 */
        const types = DIRDATA[path.type];
        let p1, p2;
        if (t < 0 || t > this.dubins_path_length(path)) {
            return [ERROR_CODE.EDUBPARAM, this._DEFAULT_CONFIG];
        }
        /* initial configuration */
        qi[0] = 0.0;
        qi[1] = 0.0;
        qi[2] = path.qi[2];
        /* generate the target configuration */
        p1 = path.segLength[0];
        p2 = path.segLength[1];
        // console.log(p1, qi, q1, types[0])
        q1 = this.dubins_segment(p1, qi, q1, types[0]);
        q2 = this.dubins_segment(p2, q1, q2, types[1]);
        if (tprime < p1) {
            q = this.dubins_segment(tprime, qi, q, types[0]);
        }
        else if (tprime < (p1 + p2)) {
            q = this.dubins_segment(tprime - p1, q1, q, types[1]);
        }
        else {
            q = this.dubins_segment(tprime - p1 - p2, q2, q, types[2]);
        }
        /* scale the target configuration, translate back to the original starting point */
        q[0] = q[0] * path.rho + path.qi[0];
        q[1] = q[1] * path.rho + path.qi[1];
        q[2] = mod2pi(q[2]);
        return [ERROR_CODE.EDUBOK, q];
    }
    dubins_LSL(out_arg) {
        let out = out_arg.slice();
        let tmp0, tmp1, p_sq;
        tmp0 = this._NS_IN.d + this._NS_IN.sa - this._NS_IN.sb;
        p_sq = 2 + this._NS_IN.d_sq - (2 * this._NS_IN.c_ab) + (2 * this._NS_IN.d * (this._NS_IN.sa - this._NS_IN.sb));
        if (p_sq >= 0) {
            tmp1 = Math.atan2((this._NS_IN.cb - this._NS_IN.ca), tmp0);
            out[0] = mod2pi(tmp1 - this._NS_IN.alpha);
            out[1] = Math.sqrt(p_sq);
            out[2] = mod2pi(this._NS_IN.beta - tmp1);
            return [ERROR_CODE.EDUBOK, out];
        }
        return [ERROR_CODE.EDUBNOPATH, out];
    }
    dubins_RSR(out_arg) {
        let out = out_arg.slice();
        let tmp0 = this._NS_IN.d - this._NS_IN.sa + this._NS_IN.sb;
        let p_sq = 2 + this._NS_IN.d_sq - (2 * this._NS_IN.c_ab) + (2 * this._NS_IN.d * (this._NS_IN.sb - this._NS_IN.sa));
        if (p_sq >= 0) {
            let tmp1 = Math.atan2((this._NS_IN.ca - this._NS_IN.cb), tmp0);
            out[0] = mod2pi(this._NS_IN.alpha - tmp1);
            out[1] = Math.sqrt(p_sq);
            out[2] = mod2pi(tmp1 - this._NS_IN.beta);
            return [ERROR_CODE.EDUBOK, out];
        }
        return [ERROR_CODE.EDUBNOPATH, out];
    }
    dubins_LSR(out_arg) {
        let out = out_arg.slice();
        let p_sq = -2 + (this._NS_IN.d_sq) + (2 * this._NS_IN.c_ab) + (2 * this._NS_IN.d * (this._NS_IN.sa + this._NS_IN.sb));
        if (p_sq >= 0) {
            let p = Math.sqrt(p_sq);
            let tmp0 = Math.atan2((-this._NS_IN.ca - this._NS_IN.cb), (this._NS_IN.d + this._NS_IN.sa + this._NS_IN.sb)) - Math.atan2(-2.0, p);
            out[0] = mod2pi(tmp0 - this._NS_IN.alpha);
            out[1] = p;
            out[2] = mod2pi(tmp0 - mod2pi(this._NS_IN.beta));
            return [ERROR_CODE.EDUBOK, out];
        }
        return [ERROR_CODE.EDUBNOPATH, out];
    }
    dubins_RSL(out_arg) {
        let out = out_arg.slice();
        let p_sq = -2 + this._NS_IN.d_sq + (2 * this._NS_IN.c_ab) - (2 * this._NS_IN.d * (this._NS_IN.sa + this._NS_IN.sb));
        if (p_sq >= 0) {
            let p = Math.sqrt(p_sq);
            let tmp0 = Math.atan2((this._NS_IN.ca + this._NS_IN.cb), (this._NS_IN.d - this._NS_IN.sa - this._NS_IN.sb)) - Math.atan2(2.0, p);
            out[0] = mod2pi(this._NS_IN.alpha - tmp0);
            out[1] = p;
            out[2] = mod2pi(this._NS_IN.beta - tmp0);
            return [ERROR_CODE.EDUBOK, out];
        }
        return [ERROR_CODE.EDUBNOPATH, out];
    }
    dubins_RLR(out_arg) {
        let out = out_arg.slice();
        let tmp0 = (6. - this._NS_IN.d_sq + 2 * this._NS_IN.c_ab + 2 * this._NS_IN.d * (this._NS_IN.sa - this._NS_IN.sb)) / 8.;
        let phi = Math.atan2(this._NS_IN.ca - this._NS_IN.cb, this._NS_IN.d - this._NS_IN.sa + this._NS_IN.sb);
        if (Math.abs(tmp0) <= 1) {
            let p = mod2pi((2 * M_PI) - Math.acos(tmp0));
            let t = mod2pi(this._NS_IN.alpha - phi + mod2pi(p / 2.));
            out[0] = t;
            out[1] = p;
            out[2] = mod2pi(this._NS_IN.alpha - this._NS_IN.beta - t + mod2pi(p));
            return [ERROR_CODE.EDUBOK, out];
        }
        return [ERROR_CODE.EDUBNOPATH, out];
    }
    dubins_LRL(out_arg) {
        let out = out_arg.slice();
        let tmp0 = (6. - this._NS_IN.d_sq + 2 * this._NS_IN.c_ab + 2 * this._NS_IN.d * (this._NS_IN.sb - this._NS_IN.sa)) / 8.;
        let phi = Math.atan2(this._NS_IN.ca - this._NS_IN.cb, this._NS_IN.d + this._NS_IN.sa - this._NS_IN.sb);
        if (Math.abs(tmp0) <= 1) {
            let p = mod2pi(2 * M_PI - Math.acos(tmp0));
            let t = mod2pi(-this._NS_IN.alpha - phi + p / 2.);
            out[0] = t;
            out[1] = p;
            out[2] = mod2pi(mod2pi(this._NS_IN.beta) - this._NS_IN.alpha - t + mod2pi(p));
            return [ERROR_CODE.EDUBOK, out];
        }
        return [ERROR_CODE.EDUBNOPATH, out];
    }
    dubins_word(pathType, out) {
        switch (pathType) {
            case DubinsPathType.LSL:
                return this.dubins_LSL(out);
            case DubinsPathType.RSL:
                return this.dubins_RSL(out);
            case DubinsPathType.LSR:
                return this.dubins_LSR(out);
            case DubinsPathType.RSR:
                return this.dubins_RSR(out);
            case DubinsPathType.LRL:
                return this.dubins_LRL(out);
            case DubinsPathType.RLR:
                return this.dubins_RLR(out);
            default:
                return [ERROR_CODE.EDUBNOPATH, out];
        }
    }
}
export default Dubins;
