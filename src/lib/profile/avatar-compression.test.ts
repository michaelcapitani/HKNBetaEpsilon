import { describe, expect, it } from "vitest";
import {
  AVATAR_MAX_DIMENSION,
  computeResizedDimensions,
} from "./avatar-compression";

describe("computeResizedDimensions", () => {
  it("does not upscale images already within 512x512", () => {
    expect(computeResizedDimensions(300, 300)).toEqual({
      width: 300,
      height: 300,
    });
    expect(computeResizedDimensions(512, 400)).toEqual({
      width: 512,
      height: 400,
    });
  });

  it("scales landscape images proportionally so width equals maxDimension", () => {
    expect(computeResizedDimensions(2048, 1024)).toEqual({
      width: AVATAR_MAX_DIMENSION,
      height: 256,
    });
  });

  it("scales portrait images proportionally so height equals maxDimension", () => {
    expect(computeResizedDimensions(1500, 3000)).toEqual({
      width: 256,
      height: AVATAR_MAX_DIMENSION,
    });
  });

  it("handles square high-res images cleanly", () => {
    expect(computeResizedDimensions(4000, 4000)).toEqual({
      width: AVATAR_MAX_DIMENSION,
      height: AVATAR_MAX_DIMENSION,
    });
  });
});
