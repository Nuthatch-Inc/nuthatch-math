import { GPU_TIMING, OP2D_RESIZE_TIMING } from '../debug.js';

export function resize(w, h) {
    const resizeStart = OP2D_RESIZE_TIMING ? performance.now() : 0;
    if (!this.isSupported || this.contextLost) {
      console.warn('[WebGLSignalAccumulator] resize skipped: isSupported=', this.isSupported, 'contextLost=', this.contextLost);
      return;
    }

    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      console.error('[WebGLSignalAccumulator] resize skipped: invalid dimensions', {
        width: w,
        height: h,
        debugLabel: this.debugLabel || null,
      });
      return;
    }

    // Store actual data dimensions first (even if texture doesn't change)
    this.dimX = w;
    this.dimY = h;

    // Canvas dimensions: square by default, actual w×h when allowNonSquare
    const canvasW = this.allowNonSquare ? w : Math.max(w, h);
    const canvasH = this.allowNonSquare ? h : Math.max(w, h);

    if (this.width === canvasW && this.height === canvasH) {
      // No-op: texture already at correct size
      if (OP2D_RESIZE_TIMING) {
        const elapsed = performance.now() - resizeStart;
        if (elapsed > 1) {
          console.log(`[Op2D][Resize] ${this.debugLabel || `acc#${this.id}`} no-op ${canvasW}x${canvasH} in ${elapsed.toFixed(1)}ms`);
        }
      }
      return;
    }

    const gl = this.gl;
    const owner = this._sharedWith ?? this;
    if (owner._readbackSourceId === this.id && owner._readbackRgba?.length > canvasW * canvasH * 4) {
      owner._readbackRgba = null;
    }
    this.width = canvasW;
    this.height = canvasH;
    if (!this._externalContext) {
      this.canvas.width = canvasW;
      this.canvas.height = canvasH;
    }

    // Recreate Texture
    if (this.accumTexture) gl.deleteTexture(this.accumTexture);
    this.accumTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.accumTexture);

    // Reallocation drops both the contents and any precision metadata.
    this.phaseTailVersion = this.packedPhaseTailVersion = -1;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, canvasW, canvasH, 0, gl.RGBA, gl.FLOAT, null);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // Recreate FBO
    if (this.fbo) gl.deleteFramebuffer(this.fbo);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.accumTexture, 0);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      console.error("WebGLSignalAccumulator: FBO incomplete", status);
      this.isSupported = false;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // Clear and resize texture pool (used for expression evaluation)
    clearTexturePool(this, true);

    if (OP2D_RESIZE_TIMING) {
      const elapsed = performance.now() - resizeStart;
      console.log(`[Op2D][Resize] ${this.debugLabel || `acc#${this.id}`} ${this.width}x${this.height} (data ${w}x${h}) in ${elapsed.toFixed(1)}ms`);
    }
  }

function clearTexturePool(target, canDelete) {
  if (canDelete) {
    for (const tex of target.texturePool) target.gl.deleteTexture(tex);
    for (const fbo of target.fboPool) target.gl.deleteFramebuffer(fbo);
  }
  target.texturePool = [];
  target.fboPool = [];
}

// A hidden staging target can discard the previous grid without allocating
// its replacement or changing the canvas shared with other windows.
export function releaseRenderTarget() {
  const gl = this.gl;
  const canDelete = gl && !this.contextLost && !gl.isContextLost();
  if (canDelete && this.accumTexture) gl.deleteTexture(this.accumTexture);
  if (canDelete && this.fbo) gl.deleteFramebuffer(this.fbo);
  this.accumTexture = null;
  this.fbo = null;
  this.width = this.height = this.dimX = this.dimY = 0;
  clearTexturePool(this, canDelete);
  const owner = this._sharedWith ?? this;
  if (owner._readbackSourceId === this.id) owner._readbackRgba = null;
}

export function _getPoolTexture(index) {
    const gl = this.gl;
    // A scratch checkout may overwrite the texture without changing
    // the accumulator's signal or its dataVersion.
    this._poolRevision = (this._poolRevision ?? 0) + 1;

    // Create textures on demand
    while (this.texturePool.length <= index) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, this.width, this.height, 0, gl.RGBA, gl.FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.texturePool.push(tex);

      // Create matching FBO
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.fboPool.push(fbo);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { texture: this.texturePool[index], fbo: this.fboPool[index] };
  }

export function setZeroCentered(centered) {
    this.zeroCentered = centered;
  }

export function setYAxisMode(mode) {
    this.yAxisMode = mode === 'image' ? 'image' : 'math';
  }

// Callers can edit an axis in place. Compare the values actually represented
// by an R32F texture, retaining signed zeros and never reusing a nonfinite grid.
function sameIndexAxis(axis, values) {
    if (axis.length !== values.length) return false;
    for (let i = 0; i < axis.length; i++) {
      const sample = Math.fround(values[i]);
      if (!Number.isFinite(sample) || !Object.is(sample, axis[i])) return false;
    }
    return true;
}

export function setIndexTextures(xIndices1D, yIndices1D) {
    if (!this.isSupported || this.contextLost) return;
    if (!xIndices1D || !yIndices1D) return;

    const gl = this.gl;
    const dimX = this.dimX;
    const dimY = this.dimY;

    // Validate dimensions
    if (xIndices1D.length !== dimX || yIndices1D.length !== dimY) {
      console.warn(`setIndexTextures: Index array lengths (${xIndices1D.length}, ${yIndices1D.length}) don't match dimensions (${dimX}, ${dimY})`);
      return;
    }

    // Most edits change only the signal. Keep two short private snapshots
    // with the owning textures so a restored context always rebuilds them.
    const previous = this._indexTextureAxes;
    if (previous && previous.gl === gl && this.texXIndices && this.texYIndices &&
        previous.texX === this.texXIndices && previous.texY === this.texYIndices &&
        sameIndexAxis(previous.x, xIndices1D) && sameIndexAxis(previous.y, yIndices1D)) return;

    const x = new Float32Array(xIndices1D);
    const y = new Float32Array(yIndices1D);
    const xIndices2D = new Float32Array(dimX * dimY);
    const yIndices2D = new Float32Array(dimX * dimY);

    for (let row = 0; row < dimY; row++) {
      const rowOffset = row * dimX;
      xIndices2D.set(x, rowOffset);
      yIndices2D.fill(y[row], rowOffset, rowOffset + dimX);
    }

    // Delete old textures if they exist
    if (this.texXIndices) {
      gl.deleteTexture(this.texXIndices);
    }
    if (this.texYIndices) {
      gl.deleteTexture(this.texYIndices);
    }

    // Create new 2D textures
    // Use texture units that won't conflict with other operations
    this.texXIndices = this._createIndexTexture(xIndices2D, dimX, dimY);
    this.texYIndices = this._createIndexTexture(yIndices2D, dimX, dimY);
    this._indexTextureAxes = { gl, texX: this.texXIndices, texY: this.texYIndices, x, y };

    this._indexTextureVersion++;
  }

export function _createIndexTexture(data, width, height) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, width, height, 0, gl.RED, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

// Private staging textures are reused across sequential terms and channels.
// Always upload, even for the same array identity: callers may mutate buffers.
function uploadSampleTexture(owner, key, data, width, height, filter, components = 1) {
    if (!owner.isSupported || owner.contextLost) return;
    const gl = owner.gl;
    const format = components === 2 ? gl.RG : gl.RED;
    const internalFormat = components === 2 ? gl.RG32F : gl.R32F;
    const widthKey = `${key}W`, heightKey = `${key}H`;
    const allocate = !owner[key] || owner[widthKey] !== width || owner[heightKey] !== height;
    gl.activeTexture(gl.TEXTURE2);
    if (!owner[key]) {
      owner[key] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, owner[key]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, owner[key]);
    }
    if (allocate) {
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, gl.FLOAT, data);
      owner[widthKey] = width;
      owner[heightKey] = height;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, format, gl.FLOAT, data);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
}

// Hold just the revision here so discarding a table can release its pixels.
export function bindPolarChirpTexture(owner, table, textureUnit) {
    const gl = owner.gl;
    if (owner._polarChirpKey !== table.revision || !owner._polarChirpTexture) {
      uploadSampleTexture(owner, '_polarChirpTexture', table.octants, table.w, table.h, gl.NEAREST, 2);
      owner._polarChirpKey = table.revision;
    }
    gl.activeTexture(gl.TEXTURE0 + textureUnit);
    gl.bindTexture(gl.TEXTURE_2D, owner._polarChirpTexture);
}

// Only an immutable fitted raster can supply a revision. Keep the token
// without retaining the pixels. Untagged uploads may reuse mutable arrays.
export function uploadImageTexture(imageData, width, height, revision = null) {
    if (!this.isSupported || this.contextLost) return;
    if (revision !== null && revision === this._imageRevision && this._imageTexture
      && this._imageTextureW === width && this._imageTextureH === height) return;
    this._imageRevision = null;
    uploadSampleTexture(this, '_imageTexture', imageData, width, height, this.gl.LINEAR);
    this._imageRevision = revision;
}

export function uploadNoiseTexture(noiseData, width, height) {
    uploadSampleTexture(this, '_noiseTexture', noiseData, width, height, this.gl?.NEAREST);
}

// Private staging slots for separable terms, never returned as published frames.
// Every call uploads: callers may mutate the same pooled source array in place.
export function get1DUploadTexture(data, unit, rowWidth = data.length) {
    const gl = this.gl;
    const height = data.length / rowWidth;
    const slots = this._lineUploadTextures ??= [];
    let slot = slots[unit];
    gl.activeTexture(gl.TEXTURE0 + unit);
    if (!slot) {
      slot = slots[unit] = { texture: gl.createTexture(), length: 0 };
      gl.bindTexture(gl.TEXTURE_2D, slot.texture);
      // The separable shaders interpolate explicitly. LINEAR would make
      // R32F incomplete even for texelFetch without OES_texture_float_linear.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, slot.texture);
    }
    const upload = scalarUploadData(this, data);
    if (slot.length !== data.length || slot.width !== rowWidth) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, rowWidth, height, 0, gl.RED, gl.FLOAT, upload);
      slot.length = data.length;
      slot.width = rowWidth;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, rowWidth, height, gl.RED, gl.FLOAT, upload);
    }
    return slot.texture;
  }

function scalarUploadData(acc, data) {
    // WebGL consumes client data synchronously; conversion scratch is never published.
    let uploadData = data;
    if (!(data instanceof Float32Array)) {
      if (acc._uploadScalar?.length !== data.length) {
        acc._uploadScalar = new Float32Array(data.length);
      }
      acc._uploadScalar.set(data);
      uploadData = acc._uploadScalar;
    }
    return uploadData;
}

// Exclusive upload workspace, never published as signal storage. Only a
// caller with an exact content key can skip filling and uploading it.
// Ordinary uploads can reuse a mutable array and always replace the key.
export function getScalarUploadTexture(data, width, height, contentKey = null) {
    const gl = this.gl;
    const upload = this._scalarUploadTexture;
    const sameSize = upload && upload.width === width && upload.height === height;
    if (sameSize && contentKey !== null && contentKey === upload.contentKey) return upload.texture;
    const samples = typeof data === 'function' ? data() : data;
    if (!sameSize) {
      if (upload) gl.deleteTexture(upload.texture);
      this._scalarUploadTexture = null;
      const texture = this.create2DTexture(samples, width, height, 0);
      this._scalarUploadTexture = { texture, width, height, contentKey };
      return texture;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, upload.texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RED, gl.FLOAT, scalarUploadData(this, samples));
    upload.contentKey = contentKey;
    return upload.texture;
}

export function create2DTexture(data, width, height, unit) {
    const uploadData = scalarUploadData(this, data);
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);

    // Upload 2D data as R32F (single channel float)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, width, height, 0, gl.RED, gl.FLOAT, uploadData);

    // Use NEAREST filtering for accurate pixel-to-pixel mapping (no interpolation)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return tex;
  }

export function create2DTextureComplex(realData, imagData, width, height, unit) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);

    // Interleave real and imag into RG32F format
    const size = width * height;
    // texImage2D consumes this client storage before returning; no reader retains it.
    if (!this._uploadRg || this._uploadRg.length !== size * 2) {
      this._uploadRg = new Float32Array(size * 2);
    }
    const rgData = this._uploadRg;
    for (let i = 0; i < size; i++) {
      rgData[i * 2] = realData[i];     // R channel = real
      rgData[i * 2 + 1] = imagData[i]; // G channel = imag
    }

    // Upload 2D data as RG32F (2-channel float)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, width, height, 0, gl.RG, gl.FLOAT, rgData);

    // Use NEAREST filtering for accurate pixel-to-pixel mapping
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return tex;
  }

export function readback(channel = 'all', region = null, destination = null, ChannelArray = Float64Array) {
    if (!this.isSupported || this.contextLost) {
      return null;  // Return null instead of zeros - let caller handle missing data
    }

    // Don't attempt readback if no data has been written yet
    if (this.dataVersion === 0) {
      return null;
    }

    const gl = this.gl;
    const { x = 0, y = 0, width = this.width, height = this.height } = region ?? {};
    if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 ||
        width < 1 || height < 1 || x + width > this.width || y + height > this.height) {
      throw new RangeError('Readback region must fit within the accumulator texture.');
    }
    const size = width * height;
    // A saved field can keep the GPU's Float32 precision directly. Default
    // readback returns independent Float64 channels. Explicit scratch belongs
    // to the synchronous caller.
    if (destination) {
      const { real, imag } = destination;
      if (channel !== 'all' || (ChannelArray !== Float64Array && ChannelArray !== Float32Array) ||
          !(real instanceof ChannelArray) || !(imag instanceof ChannelArray) ||
          real.length !== size || imag.length !== size ||
          (real.buffer === imag.buffer && real.byteOffset < imag.byteOffset + imag.byteLength &&
            imag.byteOffset < real.byteOffset + real.byteLength)) {
        throw new RangeError('Readback destination requires disjoint, exact-sized channels of the requested precision.');
      }
    }

    // Siblings read synchronously and copy out their own channels before
    // returning. Keep one transfer buffer per context, not one per image.
    const owner = this._sharedWith ?? this;
    const rgbaLen = size * 4;
    if (!owner._readbackRgba || owner._readbackRgba.length < rgbaLen) {
      owner._readbackRgba = new Float32Array(rgbaLen);
    }
    const rgba = owner._readbackRgba;
    // A smaller view can borrow this buffer without keeping it large
    // after the last full-size reader closes or shrinks.
    if (rgba.length === rgbaLen) owner._readbackSourceId = this.id;
    let success = false;

    const previousReadFramebuffer = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fbo);

    // Try float readback first - this should work with EXT_color_buffer_float on most platforms
    try {
      // Clear any previous WebGL errors
      while (gl.getError() !== gl.NO_ERROR) {}

      if (GPU_TIMING) console.time(`[Op2D GPU] gl.readPixels ${width}x${height}`);
      gl.readPixels(x, y, width, height, gl.RGBA, gl.FLOAT, rgba);
      if (GPU_TIMING) console.timeEnd(`[Op2D GPU] gl.readPixels ${width}x${height}`);

      const err = gl.getError();
      if (err === gl.NO_ERROR) {
        success = true;
      }
      // Don't log warnings for expected failures - caller will handle null return
    } catch (e) {
      // Silently fail - caller will handle null return
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previousReadFramebuffer);
    }

    if (!success) {
      // Return null - caller should handle missing data gracefully
      return null;
    }

    // A scalar phase still has no imaginary component. A packed pair
    // exposes its second component as the complete authored angle.
    if (this.hasPhaseTail || this.hasPackedPhaseTail) {
      const scalar = this.hasPhaseTail;
      const real = channel === 'imag' ? null : destination?.real ?? new ChannelArray(size);
      const imag = channel === 'real' ? null : destination?.imag ?? new ChannelArray(size);
      for (let i = 0; i < size; i++) {
        const p = i * 4 + (scalar ? 0 : 1);
        const angle = rgba[p+1] === 0 ? rgba[p] : rgba[p] + rgba[p+1];
        if (real) real[i] = scalar ? angle : rgba[i * 4];
        if (imag) imag[i] = scalar ? 0 : angle;
      }
      return real && imag ? destination ?? { real, imag } : real ?? imag;
    }
    // Extract requested channel(s)
    if (channel === 'real') {
      const result = new ChannelArray(size);
      for (let i = 0; i < size; i++) {
        result[i] = rgba[i * 4];  // R channel
      }
      return result;
    } else if (channel === 'imag') {
      const result = new ChannelArray(size);
      for (let i = 0; i < size; i++) {
        result[i] = rgba[i * 4 + 1];  // G channel
      }
      return result;
    } else {
      // Return both channels
      const real = destination?.real ?? new ChannelArray(size);
      const imag = destination?.imag ?? new ChannelArray(size);
      for (let i = 0; i < size; i++) {
        real[i] = rgba[i * 4];      // R channel
        imag[i] = rgba[i * 4 + 1];  // G channel
      }
      return destination ?? { real, imag };
    }
  }
