// Test harness only. Drive the actual port one frame at a time, carrying the
// result into the next frame. No Unreal editor, asset loading or game process.
#include "Rules/TervainRidingRules.h"
#include <cmath>
#include <iomanip>
#include <iostream>

int main() {
    FTervainRideTuning ride;
    FTervainMountStaminaTuning meter;
    if (!(std::cin >> ride.Walk >> ride.Run >> ride.Back >> ride.Accel >> ride.Brake
          >> ride.TurnStill >> ride.TurnRun >> ride.BackCone
          >> meter.Max >> meter.Drain >> meter.Recover)) return 1;
    std::cout << std::setprecision(10);
    int hz;
    while (std::cin >> hz) {
        if (hz != 30 && hz != 60 && hz != 120) return 2;
        const float dt = 1.f / hz;
        float x = 0.f, z = 0.f, stamina = meter.Max;
        FTervainRideMotion motion;
        // Two seconds to reach the fork, four to play the choice.
        for (int segment = 0; segment < 6; ++segment) {
            float dx, dz, push;
            bool gallop;
            if (!(std::cin >> dx >> dz >> push >> gallop)) return 3;
            for (int frame = 0; frame < hz; ++frame) {
                const float turn = TervainRules::SteerMount(motion, ride, dx, dz, push, gallop, dt);
                const float s = std::sin(motion.Yaw), c = std::cos(motion.Yaw);
                x += s * motion.Speed * dt;
                z += c * motion.Speed * dt;
                const bool running = TervainRules::IsGalloping(ride, gallop, motion.Speed);
                stamina = TervainRules::MountStaminaStep(meter, stamina, running, dt);
                std::cout << x << ' ' << z << ' ' << motion.Speed << ' ' << s << ' '
                          << c << ' ' << turn << ' ' << stamina << '\n';
            }
        }
    }
    return std::cin.eof() ? 0 : 4;
}
