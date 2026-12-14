"""Optional Garmin zone adjustment for the upload copy only."""
import struct

from fitdecode.utils import compute_crc


def shift_hr_zones(content):
    """Shift the session message's time_in_hr_zone values up one slot.

    iGPSPORT writes its five HR-zone times into the FIT session field
    time_in_hr_zone slots 0-4, while Garmin reads slots 1-4 as its Zones 1-4
    and discards slot 0 ("below zone 1"). The result is that iGPSPORT's lowest
    zone disappears on Garmin and every other zone shifts down one row. This
    rewrites the five slot values in place (same byte width), writes 0 into
    the discarded slot 0 and recomputes the footer CRC. Every other byte of
    the file stays identical. Garmin then shows iGPSPORT's Zones 1-4 as its
    Zones 1-4; Zone 5's time has no slot left and is dropped from the chart.

    Returns (content, shifted). Never raises: any unexpected file layout
    returns the original content unchanged, and the upload proceeds as before.
    """
    try:
        data = bytes(content)
        if len(data) < 16 or data[0] != 0x0E:
            return content, False
        definitions = {}  # local num -> (mesg, [(field num, byte size)])
        session_offset = None  # file offset of the time_in_hr_zone values
        offset = 14
        while offset < len(data) - 2:
            header = data[offset]
            if header & 0x80:  # compressed timestamp record (1-byte header)
                local = (header >> 5) & 0x3
                layout = definitions.get(local)
                if layout is None:
                    return content, False
                timestamp = next((size for num, size in layout if num == 0), 0)
                offset += 2 + sum(size for _, size in layout) - timestamp
                continue
            if header & 0x40:  # definition message
                local = header & 0x0F
                architecture = data[offset + 2]
                if architecture != 0:
                    return content, False  # big-endian layout: stay untouched
                message, field_count = struct.unpack_from('<2xHB', data, offset + 1)
                layout = []
                position = offset + 6
                for _ in range(field_count):
                    layout.append((data[position], data[position + 1]))
                    position += 3
                if header & 0x20:  # developer data definitions follow
                    dev_count = data[position]
                    position += 1
                    if dev_count and message == 18:
                        return content, False  # developer data: stay untouched
                    for _ in range(dev_count):
                        layout.append((None, data[position + 1]))
                        position += 3
                definitions[local] = (message, layout)
                offset = position
                continue
            local = header & 0x0F  # plain data message
            definition = definitions.get(local)
            if definition is None:
                return content, False
            message, layout = definition
            sizes = [size for _, size in layout]
            if message == 18:
                numbers = [num for num, _ in layout]
                if 65 in numbers:
                    position = offset + 1 + sum(sizes[:numbers.index(65)])
                    if layout[numbers.index(65)][1] == 20:
                        if session_offset is not None:
                            return content, False  # more than one session: ambiguous
                        session_offset = position
            offset += 1 + sum(sizes)
        if session_offset is None or offset != len(data) - 2:
            return content, False
        values = struct.unpack_from('<5I', data, session_offset)
        if values[0] == 0:
            return content, False  # already fixed, or no Zone 1 time at all
        shifted = bytearray(data)
        struct.pack_into('<5I', shifted, session_offset, 0, *values[:4])
        struct.pack_into('<H', shifted, len(data) - 2, compute_crc(bytes(shifted[:-2])))
        return bytes(shifted), True
    except Exception:
        return content, False
