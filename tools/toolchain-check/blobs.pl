#!/usr/bin/perl
# Prints each file of a folder as Git would name it: the hash of its contents, then its path.
# Run in the proof image on its copy of Rattle, to compare that copy with the official commit.
use strict;
use warnings;
use Digest::SHA;
use File::Find;

my $folder = shift // die "give a folder\n";
chdir $folder or die "can't enter $folder: $!\n";
my @lines;
find({ no_chdir => 1, wanted => sub {
    my $contents;
    if (-l $_) { $contents = readlink $_ }
    elsif (-f _) { open my $in, '<:raw', $_ or die "$_: $!\n"; local $/; $contents = <$in> // '' }
    else { return }
    my $hash = Digest::SHA::sha1_hex('blob ' . length($contents) . "\0" . $contents);
    push @lines, "$hash " . substr($_, 2) . "\n";
} }, '.');
print sort { substr($a, 41) cmp substr($b, 41) } @lines;
