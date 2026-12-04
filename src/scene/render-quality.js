/**
 * 渲染画质档位策略模块（零 DOM/Three 依赖，支持确定性单元测试）。
 *
 * 在 SwiftShader 软渲染或移动端窄屏下默认降到 balanced，既维持昼夜晨昏线与
 * 星系主体清晰可读，又避免无头验证或低功耗设备渲染超时。
 */

export const RENDER_QUALITY_PRESETS = {
  high: {
    tier: 'high',
    label: '高清',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    starfieldBudgetScale: 1.0,
    atmosphereShellsEnabled: true,
    backdropIntensityScale: 1.0,
  },
  balanced: {
    tier: 'balanced',
    label: '均衡',
    maxPixelRatio: 1.15,
    shadowsEnabled: true,
    shadowMapSize: 512,
    starfieldBudgetScale: 0.65,
    atmosphereShellsEnabled: true,
    backdropIntensityScale: 0.9,
  },
  eco: {
    tier: 'eco',
    label: '节能',
    maxPixelRatio: 0.9,
    shadowsEnabled: false,
    shadowMapSize: 256,
    starfieldBudgetScale: 0.38,
    atmosphereShellsEnabled: false,
    backdropIntensityScale: 0.72,
  },
};

export const RENDER_QUALITY_TIERS = ['high', 'balanced', 'eco'];

export function getRenderQualityConfig(tier) {
  if (typeof tier === 'string' && Object.prototype.hasOwnProperty.call(RENDER_QUALITY_PRESETS, tier)) {
    return RENDER_QUALITY_PRESETS[tier];
  }
  return RENDER_QUALITY_PRESETS.balanced;
}

export function isSoftwareRendererName(rendererName) {
  if (!rendererName) return false;
  return /swiftshader|llvmpipe|softpipe|mesa\s+offscreen|software\s+rasterizer|microsoft\s+basic\s+render/i.test(rendererName);
}

export function resolveDefaultQualityTier({
  viewportWidth,
  rendererName = null,
  deviceMemoryGb = null,
} = {}) {
  if (isSoftwareRendererName(rendererName)) return 'balanced';
  if (typeof viewportWidth === 'number' && viewportWidth > 0 && viewportWidth <= 640) return 'balanced';
  if (typeof deviceMemoryGb === 'number' && deviceMemoryGb > 0 && deviceMemoryGb <= 2) return 'eco';
  return 'high';
}
