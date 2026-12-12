# An example file for the docs page "Examples" (docs/writing/examples.md): ::snippet{src="./examples/plies.py"} shows code
# from a file like this one, next to the Markdown, so the snippet always matches the real code.

PLIES = [0, 45, -45, 90, 90, -45, 45, 0]  # a symmetric layup, angles in degrees


def thickness(plies, ply_mm=0.25):
    """Total laminate thickness in millimetres."""
    return len(plies) * ply_mm
